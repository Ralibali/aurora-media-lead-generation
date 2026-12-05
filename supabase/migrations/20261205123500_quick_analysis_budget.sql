CREATE TABLE IF NOT EXISTS public.quick_analysis_attempts(
  reserved_at timestamptz NOT NULL DEFAULT now(),
  ip_key text NOT NULL,
  email_key text NOT NULL
);
ALTER TABLE public.quick_analysis_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.quick_analysis_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT,INSERT,DELETE ON public.quick_analysis_attempts TO service_role;
CREATE INDEX IF NOT EXISTS quick_analysis_attempts_reserved ON public.quick_analysis_attempts(reserved_at);
CREATE OR REPLACE FUNCTION public.reserve_quick_analysis(p_ip_key text,p_email_key text,p_daily_max integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE taken integer; ip_count integer; email_count integer;
BEGIN
  IF p_ip_key !~ '^[a-f0-9]{64}$' OR p_email_key !~ '^[a-f0-9]{64}$'
    OR p_ip_key IS NULL OR p_email_key IS NULL OR p_daily_max IS NULL OR p_daily_max NOT BETWEEN 1 AND 10000 THEN RETURN false; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('aurora.quick_analysis', 1));
  DELETE FROM public.quick_analysis_attempts WHERE reserved_at <= now()-interval '24 hours';
  SELECT count(*), count(*) FILTER (WHERE ip_key=p_ip_key AND reserved_at>now()-interval '1 hour'),
    count(*) FILTER (WHERE email_key=p_email_key) INTO taken,ip_count,email_count
  FROM public.quick_analysis_attempts;
  IF taken>=p_daily_max OR ip_count>=5 OR email_count>=3 THEN RETURN false; END IF;
  INSERT INTO public.quick_analysis_attempts(ip_key,email_key) VALUES (p_ip_key,p_email_key);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_quick_analysis(text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_quick_analysis(text,text,integer) TO service_role;
