CREATE OR REPLACE FUNCTION public.registration_fields_valid(_type public.account_type, _name text, _company text, _document text, _email text, _creci text, _uf text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
SELECT coalesce(length(btrim(_email)) <= 255 AND btrim(_email) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
AND length(coalesce(_name,'')) <= 150 AND length(coalesce(_company,'')) <= 150
AND CASE WHEN _type = 'agency' THEN length(btrim(_company)) > 0 AND regexp_replace(_document,'[. /-]','','g') ~ '^[0-9]{14}$'
ELSE btrim(_name) ~ '^[^[:space:]]+[[:space:]]+[^[:space:]]+' AND regexp_replace(_document,'[. /-]','','g') ~ '^[0-9]{11}$' END
AND CASE WHEN _type = 'owner' THEN true ELSE _uf = 'SC' AND length(_creci) <= 20 AND upper(btrim(_creci)) ~ CASE WHEN _type = 'broker' THEN '^[0-9]{1,10}[[:space:]]*-?[[:space:]]*F$' ELSE '^[0-9]{1,10}[[:space:]]*-?[[:space:]]*J$' END END, false);
$$;
CREATE OR REPLACE FUNCTION public.registration_complete(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _uid AND public.registration_fields_valid(p.account_type,p.full_name,p.company_name,p.document,p.email,p.creci,p.creci_uf));
$$;
REVOKE ALL ON FUNCTION public.registration_complete(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registration_complete(uuid) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') THEN
  IF new.creci IS DISTINCT FROM old.creci OR new.creci_uf IS DISTINCT FROM old.creci_uf OR new.account_type IS DISTINCT FROM old.account_type THEN
   new.creci_status := CASE WHEN new.account_type='owner' THEN 'not_required'::public.creci_status ELSE 'pending'::public.creci_status END;
  ELSE new.creci_status := old.creci_status; END IF;
  new.subscription_until := old.subscription_until;
  new.email := old.email;
  IF coalesce(current_setting('app.completing_registration',true),'') <> auth.uid()::text OR public.registration_fields_valid(old.account_type,old.full_name,old.company_name,old.document,old.email,old.creci,old.creci_uf) THEN
   new.account_type := old.account_type;
  END IF;
 END IF;
 IF public.registration_fields_valid(old.account_type,old.full_name,old.company_name,old.document,old.email,old.creci,old.creci_uf)
 AND NOT public.registration_fields_valid(new.account_type,new.full_name,new.company_name,new.document,new.email,new.creci,new.creci_uf) THEN
  RAISE EXCEPTION 'Preencha todos os dados obrigatórios do cadastro, incluindo CPF/CNPJ e CRECI-SC com final F ou J.';
 END IF;
 RETURN new;
END;
$$;
CREATE OR REPLACE FUNCTION public.complete_registration(_type public.account_type, _name text, _company text, _document text, _creci text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; mail text; was_complete boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre para completar seu cadastro.'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro não encontrado.'; END IF;
 SELECT email INTO mail FROM auth.users WHERE id=auth.uid();
 was_complete := public.registration_complete(auth.uid());
 IF was_complete AND p.account_type <> _type THEN RAISE EXCEPTION 'O perfil de um cadastro concluído não pode ser alterado.'; END IF;
 IF NOT public.registration_fields_valid(_type,_name,_company,_document,mail,_creci,CASE WHEN _type='owner' THEN '' ELSE 'SC' END) THEN
  RAISE EXCEPTION 'Confira nome completo ou razão social, CPF/CNPJ, e-mail e CRECI-SC com final F ou J.';
 END IF;
 PERFORM set_config('app.completing_registration',auth.uid()::text,true);
 UPDATE public.profiles SET account_type=_type, full_name=CASE WHEN _type='agency' THEN btrim(_company) ELSE btrim(_name) END,
 company_name=CASE WHEN _type='agency' THEN btrim(_company) ELSE null END,
 document=regexp_replace(_document,'[. /-]','','g'), email=mail,
 creci=CASE WHEN _type='owner' THEN null ELSE upper(btrim(_creci)) END,
 creci_uf=CASE WHEN _type='owner' THEN null ELSE 'SC' END WHERE id=auth.uid();
 IF NOT was_complete THEN
  DELETE FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('owner','broker','agency');
  INSERT INTO public.user_roles(user_id,role) VALUES(auth.uid(),_type::text::public.app_role);
 END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_registration(public.account_type,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_registration(public.account_type,text,text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.account_type := 'owner'; is_email boolean := coalesce(new.raw_app_meta_data->>'provider','email')='email';
BEGIN
 IF is_email AND new.raw_user_meta_data->>'account_type' IN ('owner','broker','agency') THEN t := (new.raw_user_meta_data->>'account_type')::public.account_type; END IF;
 IF is_email AND new.raw_user_meta_data ? 'account_type' AND NOT public.registration_fields_valid(t,new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'company_name',new.raw_user_meta_data->>'document',new.email,new.raw_user_meta_data->>'creci',new.raw_user_meta_data->>'creci_uf') THEN
  RAISE EXCEPTION 'Dados obrigatórios de cadastro inválidos.';
 END IF;
 INSERT INTO public.profiles(id,account_type,full_name,email,phone,document,creci,creci_uf,company_name,creci_status)
 VALUES(new.id,t,coalesce(new.raw_user_meta_data->>'full_name',''),new.email,new.raw_user_meta_data->>'phone',
 CASE WHEN is_email THEN new.raw_user_meta_data->>'document' ELSE null END,
 CASE WHEN is_email THEN new.raw_user_meta_data->>'creci' ELSE null END,
 CASE WHEN is_email THEN new.raw_user_meta_data->>'creci_uf' ELSE null END,
 CASE WHEN is_email THEN new.raw_user_meta_data->>'company_name' ELSE null END,
 CASE WHEN t='owner' THEN 'not_required'::public.creci_status ELSE 'pending'::public.creci_status END);
 INSERT INTO public.user_roles(user_id,role) VALUES(new.id,t::text::public.app_role);
 IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE role='admin') THEN INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'admin'); END IF;
 RETURN new;
END;
$$;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.registration_complete(_user_id) AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role);
$$;
CREATE OR REPLACE FUNCTION public.is_approved_agent(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.registration_complete(_user_id) AND EXISTS(SELECT 1 FROM public.profiles WHERE id=_user_id AND account_type IN ('broker','agency') AND creci_status='approved');
$$;
CREATE OR REPLACE FUNCTION public.owns_property(_pid uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.registration_complete(_uid) AND EXISTS(SELECT 1 FROM public.properties WHERE id=_pid AND owner_id=_uid);
$$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['access_requests','app_terms','authorizations','owner_directory','payments','properties','property_days','property_notifications','property_updates'] LOOP
  EXECUTE format('CREATE POLICY registration_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.registration_complete(auth.uid())) WITH CHECK (public.registration_complete(auth.uid()))',t);
 END LOOP;
END $$;