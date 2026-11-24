CREATE OR REPLACE FUNCTION public.valid_cpf(_value text) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE d text := regexp_replace(coalesce(_value,''),'[. /[:space:]-]','','g'); n integer; i integer; s integer; check_digit integer;
BEGIN
 IF d !~ '^[0-9]{11}$' OR d = repeat(substr(d,1,1),11) THEN RETURN false; END IF;
 FOR n IN 9..10 LOOP
 s:=0;
 FOR i IN 1..n LOOP s:=s+substr(d,i,1)::integer*(n+2-i); END LOOP;
 check_digit:=(s*10)%11; IF check_digit=10 THEN check_digit:=0; END IF;
 IF check_digit<>substr(d,n+1,1)::integer THEN RETURN false; END IF;
 END LOOP; RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.valid_cpf(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.valid_cpf(text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.registration_fields_valid(_type account_type,_name text,_company text,_document text,_email text,_creci text,_uf text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
SELECT coalesce(length(btrim(_email))<=255 AND btrim(_email) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
AND length(coalesce(_name,''))<=150 AND length(coalesce(_company,''))<=150
AND CASE WHEN _type='agency' THEN length(btrim(_company))>0 AND regexp_replace(_document,'[. /-]','','g') ~ '^[0-9]{14}$'
ELSE btrim(_name) ~ '^[^[:space:]]+[[:space:]]+[^[:space:]]+' AND public.valid_cpf(_document) END
AND CASE WHEN _type='owner' THEN true ELSE _uf='SC' AND length(_creci)<=20 AND upper(btrim(_creci)) ~ CASE WHEN _type='broker' THEN '^[0-9]{1,10}[[:space:]]*-?[[:space:]]*F$' ELSE '^[0-9]{1,10}[[:space:]]*-?[[:space:]]*J$' END END,false);
$$;
CREATE TABLE public.creci_verifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 verified_by uuid NOT NULL REFERENCES public.profiles(id), official_name text NOT NULL, creci text NOT NULL, document text NOT NULL, account_type public.account_type NOT NULL,
 source_url text NOT NULL DEFAULT 'https://www.crecisc.conselho.net.br/form_pesquisa_cadastro_geral_site.php', verified_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.creci_verifications TO authenticated;
GRANT ALL ON public.creci_verifications TO service_role;
ALTER TABLE public.creci_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY verification_read ON public.creci_verifications FOR SELECT TO authenticated USING(profile_id=auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.is_approved_agent(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.registration_complete(_user_id) AND EXISTS(SELECT 1 FROM public.profiles p JOIN public.creci_verifications v ON v.profile_id=p.id AND v.creci=p.creci AND v.document=p.document AND v.account_type=p.account_type
WHERE p.id=_user_id AND p.account_type IN ('broker','agency') AND p.creci_status='approved' AND lower(regexp_replace(btrim(v.official_name),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(CASE WHEN p.account_type='agency' THEN p.company_name ELSE p.full_name END),'[[:space:]]+',' ','g')));
$$;
CREATE OR REPLACE FUNCTION public.enforce_creci_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.account_type IN ('broker','agency') AND (NEW.creci IS DISTINCT FROM OLD.creci OR NEW.creci_uf IS DISTINCT FROM OLD.creci_uf OR NEW.full_name IS DISTINCT FROM OLD.full_name OR NEW.company_name IS DISTINCT FROM OLD.company_name OR NEW.document IS DISTINCT FROM OLD.document OR NEW.account_type IS DISTINCT FROM OLD.account_type) THEN NEW.creci_status:='pending'; END IF;
 IF NEW.creci_status='approved' AND OLD.creci_status IS DISTINCT FROM 'approved' AND coalesce(current_setting('app.verifying_creci',true),'')<>NEW.id::text THEN RAISE EXCEPTION 'Confirme o nome e a situação ativa no CRECI-SC antes de aprovar.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zz_enforce_creci_review BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_creci_review();
CREATE OR REPLACE FUNCTION public.verify_creci(_profile_id uuid,_official_name text,_active boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.profiles;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Apenas o administrador pode confirmar o CRECI.'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id=_profile_id FOR UPDATE;
 IF NOT FOUND OR p.account_type NOT IN ('broker','agency') OR NOT public.registration_complete(p.id) THEN RAISE EXCEPTION 'O profissional precisa completar um cadastro válido.'; END IF;
 IF _active IS DISTINCT FROM true OR lower(regexp_replace(btrim(coalesce(_official_name,'')),'[[:space:]]+',' ','g'))<>lower(regexp_replace(btrim(CASE WHEN p.account_type='agency' THEN p.company_name ELSE p.full_name END),'[[:space:]]+',' ','g')) THEN RAISE EXCEPTION 'O CRECI deve estar ativo e o nome oficial deve corresponder ao cadastro.'; END IF;
 INSERT INTO public.creci_verifications(profile_id,verified_by,official_name,creci,document,account_type) VALUES(p.id,auth.uid(),btrim(_official_name),p.creci,p.document,p.account_type);
 PERFORM set_config('app.verifying_creci',p.id::text,true);
 UPDATE public.profiles SET creci_status='approved' WHERE id=p.id;
END $$;
REVOKE ALL ON FUNCTION public.verify_creci(uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_creci(uuid,text,boolean) TO authenticated;
