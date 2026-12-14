-- Run only in the disposable database prepared by scripts/test-sight-report-db.mjs.
-- The runner installs the actual candidate SQL; this file never copies its body.
BEGIN;
SET LOCAL statement_timeout = '15s';
INSERT INTO public.organizations(id,name) VALUES
 ('f5a01005-0000-4000-8000-000000000001','Fixture A'),
 ('f5a01005-0000-4000-8000-000000000002','Fixture B');
INSERT INTO public.brands(id,org_id,name,domain,is_demo,products) VALUES
 ('f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000001','Fixture A','example.invalid',true,'PRIVATE_PRODUCTS'),
 ('f5a01005-0000-4000-8000-000000000012','f5a01005-0000-4000-8000-000000000002','Fixture B','example.invalid',true,'PRIVATE_OTHER_ORG'),
 ('f5a01005-0000-4000-8000-000000000013','f5a01005-0000-4000-8000-000000000001','Other brand','example.invalid',true,'PRIVATE_OTHER_BRAND');
INSERT INTO public.audit_runs(id,org_id,brand_id,model_id,model_label,status,total_prompts,metrics) VALUES
 ('f5a01005-0000-4000-8000-000000000021','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','completed',4,'{"visibility_rate":0,"total":999,"PRIVATE_METRIC":1}'),
 ('f5a01005-0000-4000-8000-000000000022','f5a01005-0000-4000-8000-000000000002','f5a01005-0000-4000-8000-000000000012','fixture','Fixture','completed',1,'{}'),
 ('f5a01005-0000-4000-8000-000000000023','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','partial',8,'{"visibility_rate":0.01}'),
 ('f5a01005-0000-4000-8000-000000000024','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','failed',1,'{}'),
 ('f5a01005-0000-4000-8000-000000000025','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','running',1,'{}'),
 ('f5a01005-0000-4000-8000-000000000026','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','pending',1,'{}'),
 ('f5a01005-0000-4000-8000-000000000027','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','completed',1,'{}'),
 ('f5a01005-0000-4000-8000-000000000028','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000013','fixture','Fixture','completed',1,'{}'),
 ('f5a01005-0000-4000-8000-000000000029','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','completed',2,'{}'),
 ('f5a01005-0000-4000-8000-000000000030','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','fixture','Fixture','completed',1,'{}');
INSERT INTO public.audit_results(id,org_id,run_id,prompt_text,classification,raw_answer,error) VALUES
 ('f5a01005-0000-4000-8000-000000000031','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000021','Recommended','RECOMMENDED','PRIVATE_VALID_TEXT',''),
 ('f5a01005-0000-4000-8000-000000000032','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000021','Cited','CITED','PRIVATE_VALID_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000033','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000021','Mentioned','MENTIONED','PRIVATE_VALID_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000034','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000021','Real absence','ABSENT','PRIVATE_OTHER_BRAND_ANSWER',null),
 ('f5a01005-0000-4000-8000-000000000035','f5a01005-0000-4000-8000-000000000002','f5a01005-0000-4000-8000-000000000021','PRIVATE_CROSS_ORG_RESULT','ABSENT','PRIVATE_OTHER_ORG',null),
 ('f5a01005-0000-4000-8000-000000000042','f5a01005-0000-4000-8000-000000000002','f5a01005-0000-4000-8000-000000000022','PRIVATE_OTHER_RUN','ABSENT','PRIVATE_OTHER_ORG',null),
 ('f5a01005-0000-4000-8000-000000000051','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','Partial recommendation','RECOMMENDED','PRIVATE_VALID_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000052','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','Partial real absence','ABSENT','PRIVATE_OTHER_BRAND_ANSWER',null),
 ('f5a01005-0000-4000-8000-000000000053','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','PRIVATE_FAILED','ABSENT',null,'PRIVATE_PROVIDER_ERROR'),
 ('f5a01005-0000-4000-8000-000000000054','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','PRIVATE_WHITESPACE','ABSENT',E' \t\r\n\f ',null),
 ('f5a01005-0000-4000-8000-000000000055','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','PRIVATE_EMPTY','ABSENT','',null),
 ('f5a01005-0000-4000-8000-000000000056','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','PRIVATE_NULL','ABSENT',null,null),
 ('f5a01005-0000-4000-8000-000000000057','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','PRIVATE_UNICODE','ABSENT',U&'\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF',null),
 ('f5a01005-0000-4000-8000-000000000058','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000023','PRIVATE_ERROR_WHITESPACE','ABSENT','PRIVATE_TEXT_WITH_ERROR',' '),
 ('f5a01005-0000-4000-8000-000000000059','f5a01005-0000-4000-8000-000000000002','f5a01005-0000-4000-8000-000000000023','PRIVATE_PARTIAL_OTHER_ORG','ABSENT','PRIVATE_OTHER_ORG',null),
 ('f5a01005-0000-4000-8000-000000000061','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000024','Failed run valid row','ABSENT','PRIVATE_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000062','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000025','Running valid row','ABSENT','PRIVATE_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000063','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000026','Pending valid row','ABSENT','PRIVATE_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000064','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000027','No valid evidence','ABSENT',' ',null),
 ('f5a01005-0000-4000-8000-000000000065','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000028','Other brand','ABSENT','PRIVATE_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000066','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000029','Missing other answer','MENTIONED','PRIVATE_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000067','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000030','Planned answer','ABSENT','PRIVATE_TEXT',null),
 ('f5a01005-0000-4000-8000-000000000068','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000030','Unplanned surplus answer','ABSENT','PRIVATE_TEXT',null);
INSERT INTO public.citations(org_id,result_id,url) VALUES
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000031','https://example.invalid/public'),
 ('f5a01005-0000-4000-8000-000000000002','f5a01005-0000-4000-8000-000000000031','https://example.invalid/PRIVATE_CROSS_ORG'),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000035','https://example.invalid/PRIVATE_CROSS_RESULT'),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000051','https://example.invalid/partial-valid'),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000053','https://example.invalid/PRIVATE_FAILED_RESULT'),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000054','https://example.invalid/PRIVATE_EMPTY_RESULT');
INSERT INTO public.findings(id,org_id,brand_id,run_id,title,evidence_result_ids) VALUES
 ('f5a01005-0000-4000-8000-000000000071','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000021','Valid finding','{f5a01005-0000-4000-8000-000000000031}'),
 ('f5a01005-0000-4000-8000-000000000072','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000021','Partial overlap','{f5a01005-0000-4000-8000-000000000031,f5a01005-0000-4000-8000-000000000042}'),
 ('f5a01005-0000-4000-8000-000000000073','f5a01005-0000-4000-8000-000000000002','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000021','Wrong org','{f5a01005-0000-4000-8000-000000000031}'),
 ('f5a01005-0000-4000-8000-000000000074','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000013','f5a01005-0000-4000-8000-000000000021','Wrong brand','{f5a01005-0000-4000-8000-000000000031}'),
 ('f5a01005-0000-4000-8000-000000000075','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000023','Truncated old evidence','{f5a01005-0000-4000-8000-000000000051}'),
 ('f5a01005-0000-4000-8000-000000000076','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000021','Empty IDs','{}'),
 ('f5a01005-0000-4000-8000-000000000077','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000022','Wrong run','{f5a01005-0000-4000-8000-000000000031}'),
 ('f5a01005-0000-4000-8000-000000000078','f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000021','Null evidence ID','{f5a01005-0000-4000-8000-000000000031,NULL}');
INSERT INTO public.actions(org_id,brand_id,finding_id,title,rationale,priority,owner)
 SELECT 'f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000071','Valid action '||n,'Based on valid evidence',n,'PRIVATE_OWNER' FROM generate_series(1,13) n;
INSERT INTO public.actions(org_id,brand_id,finding_id,title,rationale,priority)
 SELECT 'f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011',id,'PRIVATE_INVALID_FINDING_ACTION','PRIVATE_OLD_TOTALS',0 FROM public.findings WHERE id<>'f5a01005-0000-4000-8000-000000000071';
INSERT INTO public.actions(org_id,brand_id,title,rationale,priority) VALUES
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','PRIVATE_UNBOUND_ACTION','No evidence',0),
 ('f5a01005-0000-4000-8000-000000000002','f5a01005-0000-4000-8000-000000000011','PRIVATE_CROSS_ORG_ACTION','Wrong organization',0);
INSERT INTO public.reports(org_id,brand_id,run_id,title,summary,share_token,is_shared)
 SELECT org_id,brand_id,id,'Fixture report','PRIVATE_OLD_SUMMARY','regression-run-'||right(id::text,2),true FROM public.audit_runs;
UPDATE public.reports SET summary='Complete public summary' WHERE share_token='regression-run-21';
INSERT INTO public.reports(org_id,brand_id,run_id,title,share_token,is_shared) VALUES
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011',null,'No run','regression-no-run',true),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000012',null,'Wrong brand','regression-cross-brand',true),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000022','Wrong run org','regression-cross-run',true),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000028','Wrong run brand','regression-run-brand',true),
 ('f5a01005-0000-4000-8000-000000000001','f5a01005-0000-4000-8000-000000000011','f5a01005-0000-4000-8000-000000000021','Disabled','regression-disabled',false);

SET LOCAL ROLE anon;
DO $assert$
DECLARE answer jsonb; token text;
BEGIN
 FOREACH token IN ARRAY ARRAY[NULL,'short',repeat('x',121),'regression-missing','regression-disabled','regression-cross-brand','regression-cross-run','regression-run-brand','regression-no-run','regression-run-24','regression-run-25','regression-run-26','regression-run-27','regression-run-30'] LOOP
  IF public.aurora_shared_report(token) IS DISTINCT FROM '{"found":false}'::jsonb THEN RAISE EXCEPTION 'Invalid token/run exposed: %',token; END IF;
 END LOOP;
 answer:=public.aurora_shared_report('regression-run-21');
 IF answer->>'found'<>'true' OR answer->>'evidence_version'<>'2' OR answer#>>'{run,mode}'<>'demo' THEN RAISE EXCEPTION 'Valid demo report lost'; END IF;
 IF answer#>>'{evidence,complete}'<>'true' OR answer#>>'{evidence,valid_results}'<>'4' OR answer#>>'{evidence,total_prompts}'<>'4' THEN RAISE EXCEPTION 'Valid evidence counts wrong'; END IF;
 IF jsonb_array_length(answer->'results')<>4 OR jsonb_array_length(answer->'citations')<>1 THEN RAISE EXCEPTION 'Cross-organization evidence/citation leak'; END IF;
 IF jsonb_array_length(answer->'actions')<>12 OR answer#>>'{actions,0,priority}'<>'1' THEN RAISE EXCEPTION 'Action evidence/cap/order wrong'; END IF;
 IF answer#>>'{report,summary}'<>'Complete public summary' THEN RAISE EXCEPTION 'Complete summary lost'; END IF;
 IF answer->'run' ? 'metrics' OR answer::text LIKE '%PRIVATE_%' THEN RAISE EXCEPTION 'Historical metrics/private data leaked'; END IF;
 IF answer->'report' ?| ARRAY['org_id','brand_id','run_id','share_token','is_shared'] OR answer->'brand' ?| ARRAY['id','org_id','client_id','products','aliases'] OR answer->'run' ?| ARRAY['org_id','brand_id','created_by','error','cost_estimate_usd','model_id'] THEN RAISE EXCEPTION 'Private fields leaked'; END IF;
 answer:=public.aurora_shared_report('regression-run-23');
 IF answer->>'found'<>'true' OR answer#>>'{evidence,complete}'<>'false' OR answer#>>'{evidence,valid_results}'<>'2' OR answer#>>'{evidence,excluded_results}'<>'6' THEN RAISE EXCEPTION 'Partial evidence counts wrong'; END IF;
 IF jsonb_array_length(answer->'results')<>2 OR jsonb_array_length(answer->'citations')<>1 THEN RAISE EXCEPTION 'Failed/blank/cross-org result or citation exposed'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(answer->'results') x WHERE x->>'classification'='ABSENT')<>1 THEN RAISE EXCEPTION 'Invalid evidence became measured absence'; END IF;
 IF answer->'actions'<>'[]'::jsonb OR answer#>'{report,summary}'<>'null'::jsonb OR answer::text LIKE '%PRIVATE_%' THEN RAISE EXCEPTION 'Partial report retained historical claims'; END IF;
 answer:=public.aurora_shared_report('regression-run-29');
 IF answer#>>'{evidence,complete}'<>'false' OR answer->'actions'<>'[]'::jsonb OR answer#>'{report,summary}'<>'null'::jsonb THEN RAISE EXCEPTION 'Missing answers retained historical claims'; END IF;
END;
$assert$;
SET LOCAL ROLE authenticated;
DO $assert$
BEGIN
 IF public.aurora_shared_report('regression-run-21')->>'found'<>'true' THEN RAISE EXCEPTION 'Authenticated valid report failed'; END IF;
 IF public.aurora_shared_report('regression-disabled') IS DISTINCT FROM '{"found":false}'::jsonb THEN RAISE EXCEPTION 'Authentication bypassed share switch'; END IF;
 IF EXISTS (SELECT 1 FROM public.audit_results) THEN RAISE EXCEPTION 'RPC granted direct raw-evidence access'; END IF;
END;
$assert$;
RESET ROLE;
DO $assert$
BEGIN
 IF EXISTS (SELECT 1 FROM pg_proc p, LATERAL aclexplode(p.proacl) a WHERE p.oid='public.aurora_shared_report(text)'::regprocedure AND a.grantee=0 AND a.privilege_type='EXECUTE') THEN RAISE EXCEPTION 'PUBLIC execute not revoked'; END IF;
 IF NOT has_function_privilege('anon','public.aurora_shared_report(text)','EXECUTE') OR NOT has_function_privilege('authenticated','public.aurora_shared_report(text)','EXECUTE') THEN RAISE EXCEPTION 'Explicit grants lost'; END IF;
 IF EXISTS (SELECT 1 FROM pg_proc WHERE oid='public.aurora_shared_report(text)'::regprocedure AND (NOT prosecdef OR NOT ('search_path=public, pg_temp'=ANY(proconfig)))) THEN RAISE EXCEPTION 'Definer/search_path configuration failed'; END IF;
END;
$assert$;
ROLLBACK;
