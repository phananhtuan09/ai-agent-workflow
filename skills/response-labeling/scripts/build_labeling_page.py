#!/usr/bin/env python3
"""Extract steps (prompt + tool calls + final response) from Claude Code logs and write a self-contained HTML labeling page."""
import argparse, html, json, re, sys
from pathlib import Path

FIX = re.compile(r"không phải|sai rồi|\bsai\b|chưa đúng|làm lại|không đúng|\b(no|wrong|stop|revert|undo|that'?s not|incorrect)\b", re.I)
SECRET = re.compile(r"(sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|Bearer\s+[\w.-]+|[\w.+-]+@[\w-]+\.[\w.-]+|\b\d{1,3}(?:\.\d{1,3}){3}\b|/home/[^/\s]+)")
CLIP = 600


def clean(text, n=CLIP):
    text = SECRET.sub("[redacted]", str(text))
    return text if len(text) <= n else text[:n] + f" …[+{len(text) - n} chars]"


def blocks(msg):
    c = msg.get("content", "")
    return [{"type": "text", "text": c}] if isinstance(c, str) else [b for b in c if isinstance(b, dict)]


def steps_of(path):
    steps, cur, calls = [], None, {}
    for line in path.open(encoding="utf-8", errors="replace"):
        try:
            r = json.loads(line)
        except ValueError:
            continue
        if r.get("type") not in ("user", "assistant") or r.get("isSidechain") or r.get("isMeta"):
            continue
        for b in blocks(r.get("message", {})):
            t = b.get("type")
            if r["type"] == "user" and t == "text" and not b["text"].startswith("<"):
                cur = {"session": path.stem[:8], "prompt": b["text"], "before": steps[-1]["response"][-400:] if steps else "", "tools": [], "response": "", "skills": set()}
                steps.append(cur)
                if cur["prompt"].startswith("/"):
                    cur["skills"].add(cur["prompt"].split()[0][1:])
            elif cur is None:
                continue
            elif t == "tool_use":
                inp = b.get("input", {})
                if b.get("name") == "Skill":
                    cur["skills"].add(inp.get("skill", "?"))
                tool = {"name": b.get("name"), "input": clean(json.dumps(inp, ensure_ascii=False), 200), "result": "", "error": False, "key": b.get("name", "") + json.dumps(inp, sort_keys=True)}
                cur["tools"].append(tool)
                calls[b.get("id")] = tool
            elif t == "tool_result" and b.get("tool_use_id") in calls:
                out = b.get("content", "")
                out = " ".join(x.get("text", "") for x in out if isinstance(x, dict)) if isinstance(out, list) else out
                calls[b["tool_use_id"]].update(result=clean(out, 300), error=bool(b.get("is_error")))
            elif r["type"] == "assistant" and t == "text" and b["text"].strip():
                cur["response"] = b["text"]  # last text wins = final response
    return [s for s in steps if s["response"]]


def score(steps):
    for i, s in enumerate(steps):
        nxt = steps[i + 1]["prompt"] if i + 1 < len(steps) and steps[i + 1]["session"] == s["session"] else ""
        sig = []
        if FIX.search(nxt[:300]): sig.append("user corrected next")
        errs = sum(t["error"] for t in s["tools"])
        if errs: sig.append(f"{errs} tool errors")
        keys = [t.pop("key") for t in s["tools"]]
        if keys and max(map(keys.count, keys)) >= 3: sig.append("repeated calls")
        if s["skills"]: sig.append("skill")
        s["signals"], s["score"] = sig, len(sig) + 2 * ("user corrected next" in sig)
        s["skills"] = sorted(s["skills"])


PAGE = """<!doctype html><meta charset=utf-8><title>Gán nhãn response</title>
<style>body{font:14px system-ui;max-width:900px;margin:auto;padding:1em}.s{border:1px solid #ccc;border-radius:6px;margin:1em 0;padding:.8em}
pre{white-space:pre-wrap;background:#f6f6f6;padding:.5em;margin:.3em 0}.sig{color:#b45309}.err{color:#b91c1c}label{margin-right:.8em}
.bar{position:sticky;top:0;background:#fff;padding:.5em 0;border-bottom:1px solid #ccc}input[type=text]{width:60%}</style>
<div class=bar><b id=n></b> <button onclick=exp()>Export JSON</button> <small>Lưu tự động trong trình duyệt</small></div><div id=root></div>
<script>
const D=__DATA__,K='labels:'+D.id,L=JSON.parse(localStorage.getItem(K)||'{}'),LB=[['ok','Ổn'],['wrong','Sai'],['bloat','Thừa/lan man'],['missing','Bỏ sót']];
const e=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
root.innerHTML=D.steps.map((s,i)=>`<div class=s><b>#${i+1}</b> ${e(s.session)} <span class=sig>${e(s.signals.join(', '))}</span> ${s.skills.map(k=>'<code>'+e(k)+'</code>').join(' ')}
${s.before?`<pre style="color:#666"><b>Trước đó:</b> …${e(s.before)}</pre>`:''}<pre><b>Prompt:</b> ${e(s.prompt.slice(0,1500))}</pre>
<details><summary>${s.tools.length} tool calls</summary>${s.tools.map(t=>`<pre class="${t.error?'err':''}">${e(t.name)} ${e(t.input)}\\n→ ${e(t.result)}</pre>`).join('')}</details>
<pre><b>Response:</b> ${e(s.response.slice(0,3000))}</pre>
${LB.map(([v,t])=>`<label><input type=radio name=l${i} value=${v} ${(L[i]||{}).label==v?'checked':''} onchange="set(${i},'label',this.value)">${t}</label>`).join('')}
<input type=text placeholder="Ghi chú" value="${e((L[i]||{}).note||'')}" onchange="set(${i},'note',this.value)"></div>`).join('');
function set(i,k,v){L[i]=Object.assign(L[i]||{},{[k]:v});localStorage.setItem(K,JSON.stringify(L));cnt()}
function cnt(){n.textContent=Object.values(L).filter(x=>x.label).length+'/'+D.steps.length+' đã gán nhãn'}cnt();
function exp(){const out=D.steps.map((s,i)=>Object.assign({},s,L[i]||{label:null}));
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,1)],{type:'application/json'}));a.download='labels-'+D.id+'.json';a.click()}
</script>"""


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("logs", nargs="+", help="session .jsonl files or directories (e.g. ~/.claude/projects/<project>)")
    ap.add_argument("--top", type=int, default=40, help="keep the N most suspicious steps")
    ap.add_argument("--skill", help="keep only steps involving this skill")
    ap.add_argument("--out", default="labeling.html")
    a = ap.parse_args()
    files = [f for p in map(Path, a.logs) for f in ([p] if p.is_file() else sorted(p.rglob("*.jsonl")))]
    steps = []
    for f in files:
        s = steps_of(f)
        score(s)
        steps += s
    if a.skill:
        steps = [s for s in steps if a.skill in s["skills"]]
    steps = sorted(steps, key=lambda s: -s["score"])[: a.top]
    for s in steps:
        s["prompt"], s["response"], s["before"] = clean(s["prompt"], 1500), clean(s["response"], 3000), clean(s["before"], 400)
    data = {"id": Path(a.out).stem, "steps": steps}
    Path(a.out).write_text(PAGE.replace("__DATA__", json.dumps(data, ensure_ascii=False).replace("</", "<\\/")), encoding="utf-8")
    print(f"{len(files)} sessions → {len(steps)} steps → {a.out}")


if __name__ == "__main__":
    sys.exit(main())
