-- Apply only to the existing Aurora Sight database xsrjgnqhkfjmmhywxnsn.
-- The migration runner owns the transaction. This changes no report or audit rows.
CREATE OR REPLACE FUNCTION public.aurora_shared_report(_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r public.reports%ROWTYPE; run public.audit_runs%ROWTYPE; answer jsonb;
BEGIN
  IF _token IS NULL OR length(_token) < 8 OR length(_token) > 120 THEN
    RETURN jsonb_build_object('found',false);
  END IF;
  SELECT * INTO r FROM public.reports WHERE share_token = _token AND is_shared = true LIMIT 1;
  IF NOT FOUND OR r.run_id IS NULL THEN RETURN jsonb_build_object('found',false); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.brands WHERE id=r.brand_id AND org_id=r.org_id) THEN
    RETURN jsonb_build_object('found',false);
  END IF;
  SELECT * INTO run FROM public.audit_runs
    WHERE id=r.run_id AND brand_id=r.brand_id AND org_id=r.org_id
      AND status IN ('completed','partial');
  IF NOT FOUND THEN RETURN jsonb_build_object('found',false); END IF;

  -- One evidence set feeds results, citations and action provenance. The trim
  -- characters match JavaScript String.trim() in generateFindings; PostgreSQL's
  -- default btrim would incorrectly accept tabs/newlines and Unicode whitespace.
  WITH scoped_results AS MATERIALIZED (
    SELECT * FROM public.audit_results WHERE run_id=run.id AND org_id=r.org_id
  ), valid_results AS MATERIALIZED (
    SELECT * FROM scoped_results
    WHERE coalesce(error,'')=''
      AND raw_answer IS NOT NULL
      AND btrim(raw_answer,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')<>''
  ), evidence AS (
    SELECT (SELECT count(*) FROM valid_results)::integer AS valid_results,
      ((SELECT count(*) FROM scoped_results)-(SELECT count(*) FROM valid_results))::integer AS excluded_results,
      run.total_prompts AS total_prompts
  ), coverage AS (
    SELECT *, run.status='completed' AND run.failed_prompts=0
      AND excluded_results=0 AND total_prompts=valid_results AS complete FROM evidence
  )
  SELECT CASE WHEN e.valid_results=0 OR e.total_prompts<e.valid_results+e.excluded_results
    THEN jsonb_build_object('found',false) ELSE jsonb_build_object(
    'found',true,'evidence_version',2,
    'evidence',jsonb_build_object('valid_results',e.valid_results,'excluded_results',e.excluded_results,'total_prompts',e.total_prompts,'complete',e.complete),
    'report',jsonb_build_object('id',r.id,'title',r.title,'summary',CASE WHEN e.complete THEN r.summary ELSE NULL END,'created_at',r.created_at),
    'brand',(SELECT to_jsonb(b) FROM (SELECT name,domain,country,language,description,is_demo FROM public.brands WHERE id=r.brand_id AND org_id=r.org_id) b),
    -- Stored metrics may include historical invalid evidence. The product API
    -- recomputes them with the existing computeMetrics, using only these results.
    'run',(SELECT to_jsonb(a) FROM (SELECT id,label,model_label,provider,search_mode,mode,status,started_at,completed_at,total_prompts FROM public.audit_runs WHERE id=run.id AND org_id=r.org_id AND brand_id=r.brand_id) a),
    'results',(SELECT jsonb_agg(to_jsonb(a) ORDER BY a.classification,a.id) FROM (SELECT id,prompt_text,intent,classification,classification_reason,competitor_mentions FROM valid_results) a),
    -- Historical findings can contain aggregate claims with a truncated evidence
    -- list. Do not publish any old action/summary when evidence was excluded or
    -- the run is incomplete, even if its remaining IDs happen to be valid.
    'actions',CASE WHEN NOT e.complete THEN '[]'::jsonb ELSE coalesce((
      SELECT jsonb_agg(to_jsonb(a) ORDER BY a.priority,a.id) FROM (
        SELECT a.id,a.title,a.category,a.rationale,a.priority,a.status
        FROM public.actions a JOIN public.findings f ON f.id=a.finding_id
        WHERE a.brand_id=r.brand_id AND a.org_id=r.org_id
          AND f.brand_id=r.brand_id AND f.org_id=r.org_id AND f.run_id=run.id
          AND cardinality(f.evidence_result_ids)>0
          AND NOT EXISTS (SELECT 1 FROM unnest(f.evidence_result_ids) AS x(id)
            WHERE NOT EXISTS (SELECT 1 FROM valid_results v WHERE v.id=x.id))
        ORDER BY a.priority,a.id LIMIT 12
      ) a),'[]'::jsonb) END,
    'citations',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM (
      SELECT c.id,c.url,c.domain,c.is_brand_domain,c.result_id FROM public.citations c
      JOIN valid_results v ON v.id=c.result_id WHERE c.org_id=r.org_id
    ) c),'[]'::jsonb)
  ) END INTO answer FROM coverage e;
  RETURN answer;
END;
$$;
REVOKE ALL ON FUNCTION public.aurora_shared_report(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.aurora_shared_report(text) TO anon,authenticated;
