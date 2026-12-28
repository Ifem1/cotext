import json,random,subprocess,time,urllib.request,os,pathlib
cases=json.load(open("holdout.json"))
policy="Accept only explicit current citizenship or completed naturalization, not birthplace, residence, pending application or renounced citizenship."
base="Decide whether the passage supports the person's current citizenship of the target country. Output only YES or NO. Do not infer from facts not in the passage."
pairs=[(c,arm) for c in cases for arm in ('fixed','versioned_file','meko_verified_artifact')]
random.Random(1228).shuffle(pairs)
port=7789
with open("llama-server.log","w") as log:
 p=subprocess.Popen(["./llama/llama-b13731/llama-server","-m","model.gguf","--host","127.0.0.1","--port",str(port),"-c","1024","-t","4","--n-gpu-layers","0"],stdout=log,stderr=log)
 try:
  for i in range(100):
   try:
    urllib.request.urlopen(f"http://127.0.0.1:{port}/health",timeout=1);break
   except Exception:time.sleep(.5)
  else:raise RuntimeError("engine startup failed")
  with open("holdout-results.jsonl","w") as results:
   for c,arm in pairs:
    prompt=base+("\nApproved policy: "+policy if arm!="fixed" else "")+"\nPassage: "+c["passage"]+"\nTarget: "+c["target"]
    payload={"messages":[{"role":"system","content":"You are an evidence-based annotation reviewer."},{"role":"user","content":prompt}],"temperature":0,"seed":123,"max_tokens":5}
    t=time.perf_counter()
    try:
     request=urllib.request.Request(f"http://127.0.0.1:{port}/v1/chat/completions",data=json.dumps(payload).encode(),headers={"Content-Type":"application/json"})
     response=json.load(urllib.request.urlopen(request,timeout=60))
     raw=response["choices"][0]["message"]["content"].strip()
     decision=raw.upper().strip(" .\n")
     r={"id":c["id"],"arm":arm,"gold":c["gold"],"raw":raw,"decision":decision,"correct":decision==c["gold"],"usage":response.get("usage"),"elapsed_s":round(time.perf_counter()-t,4)}
    except Exception as e:r={"id":c["id"],"arm":arm,"gold":c["gold"],"error":type(e).__name__,"correct":False}
    results.write(json.dumps(r)+"\n");results.flush()
  data=[json.loads(l) for l in open("holdout-results.jsonl")]
  for arm in ('fixed','versioned_file','meko_verified_artifact'):
   rows=[r for r in data if r['arm']==arm];print(arm, "correct",sum(r['correct'] for r in rows),"of",len(rows),"false_approvals",sum(r['gold']=='NO' and r.get('decision')=='YES' for r in rows),"invalid",sum(r.get('decision') not in ['YES','NO'] for r in rows),"input_tokens",sum(r.get('usage',{}).get('prompt_tokens',0) for r in rows))
 finally:p.terminate();p.wait(timeout=10)
