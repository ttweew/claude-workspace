# 英文摘要的數字和中文摘要是不是同一批（12/28：中文改了 91.2%，英文還是 90.1%，漏改過一次）
#   python3 -I abstract.py <報告初稿的文字> <英文摘要讀回來的 JSON 或文字>
import re,sys
zh=open(sys.argv[1],encoding='utf-8').read(); en=open(sys.argv[2],encoding='utf-8').read()
i=zh.index('摘要'); zh=zh[i:zh.index('\n## ',i+20) if '\n## ' in zh[i+20:] else i+3000]
num=lambda t:{x.rstrip('.') for x in re.findall(r'\d+(?:\.\d+)?',t.replace(',',''))}
a,b=num(zh),num(en)
WORDS={'0','100','7','10'}      # 英文寫成單字的（seven、ten）
print('中文摘要的數字',sorted(a,key=float)); print('英文摘要的數字',sorted(b,key=float))
print('英文有、中文沒有：',sorted(b-a,key=float)or'沒有'); print('中文有、英文沒有：',sorted(a-b-WORDS,key=float)or'沒有')
