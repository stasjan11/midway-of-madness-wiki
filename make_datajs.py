import json
p=r"F:\Progi\ai.opencode.desktop\Projects\midway-wiki\data.json"
d=json.load(open(p,encoding='utf-8'))
s=json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
open(r"F:\Progi\ai.opencode.desktop\Projects\midway-wiki\data.js",'w',encoding='utf-8').write('window.DATA = '+s+';\n')
print('ok',len(s))
