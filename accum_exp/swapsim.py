# 官方資料表換掉模擬的那幾列（k=3），再加手換位置的：python3 -I swapsim.py <底表> <新的模擬> <輸出>
import json,sys
b=json.load(open(sys.argv[1])); d=json.load(open(sys.argv[2])); keep=[r for r in b['rows'] if r[2]!=3]; new=[r for r in d['rows'] if r[2]==3]; b['rows']=keep+new
json.dump(b,open(sys.argv[3],'w'),ensure_ascii=False,separators=(',',':')); print(len(keep),'+',len(new),'=',len(b['rows']))
