"""Small annotated English course. Build a copy grammar from aligned examples."""
from pathlib import Path
import json,re

# These forms supply labelled demonstrations for a constrained semantic parser.
lessons=[]
def teach(intent, relation, patterns, polarity=True):
    for p in patterns.split('|'):
        examples=[]
        for subject,obj in [('Nora','a lantern'),('Finn','a kite')]:
            slots={k:v for k,v in [('S',subject),('O',obj)] if k in p.split()}
            sentence=' '.join(slots.get(w,w) for w in p.split())
            examples.append((sentence,slots))
        patterns_found=[]
        for sentence,slots in examples:
            shape=sentence
            for key,chunk in slots.items():
                shape=re.sub(r'\b'+re.escape(chunk)+r'\b',key,shape)
            patterns_found.append(shape)
        assert len(set(patterns_found))==1
        lessons.append([intent,relation,patterns_found[0],int(polarity)])

for aux in ['is','are','am']:
    for loc in ['on','under','behind','near','next to','from']:
        teach('say',loc,f'S {aux} {loc} O')
        teach('say',loc,f'S {aux} not {loc} O',False)
        teach('check',loc,f'{aux} S {loc} O')
        teach('reverse',loc,f'who {aux} {loc} O|what {aux} {loc} O')
    teach('ask','from',f'where {aux} S from')
    teach('say','place',f'S {aux} in O|S {aux} at O|S {aux} located in O|S {aux} inside O')
    teach('say','place',f'S {aux} not in O|S {aux} not at O',False)
    teach('say','named',f'S {aux} called O|S {aux} named O')
    teach('say','age',f'S {aux} O years old|S {aux} O year old')
    teach('say','be',f'S {aux} O')
    teach('say','be',f'S {aux} not O',False)
    teach('check','place',f'{aux} S in O|{aux} S at O|{aux} S located in O')
    teach('check','be',f'{aux} S O')
    teach('ask','where',f'where {aux} S|where {aux} S located')
    teach('ask','color',f'what color {aux} S|what colour {aux} S|what {aux} the color of S|what {aux} the colour of S')
    teach('ask','age',f'how old {aux} S')
    teach('ask','named',f'what {aux} S called')
    teach('ask','type',f'what kind of animal {aux} S|what type of animal {aux} S|what kind of thing {aux} S')
    teach('ask','about',f'what {aux} S|who {aux} S')
    teach('reverse','place',f'who {aux} in O|what {aux} in O')
    teach('reverse','be',f'who {aux} O')
teach('ask','all','tell me about S|what do you know about S|describe S|what have you learned about S|what have you learnt about S')
teach('say','born','S was born in O|S were born in O')
teach('ask','born','where was S born|where were S born')
teach('check','born','was S born in O|were S born in O')
teach('reverse','home','who lives in O|what lives in O|who resides in O')
teach('say','home','S lives in O|S live in O|S resides in O|S reside in O')
teach('say','home','S does not live in O|S do not live in O',False)
teach('say','can','S can O|S is able to O|S are able to O')
teach('say','can','S cannot O|S can not O',False)
teach('check','can','can S O')
teach('ask','can','what can S do|what can S')
teach('reverse','can','who can O|what can O')
for a in ['does','do']:
    teach('ask','number',f'how many O {a} S have')
    teach('ask','home',f'where {a} S live|where {a} S reside')
    teach('check','home',f'{a} S live in O|{a} S reside in O')
    teach('check','verb',f'{a} S V O')
    teach('ask','verb',f'what {a} S V|who {a} S V|what food {a} S V')
    teach('say','verb',f'S {a} not V O',False)
    teach('ask','can',f'what {a} S do')
teach('say','verb','S V O')
teach('reverse','verb','who V O|what V O')
teach('say','type','S means O|S mean O|S is a kind of O|S is a type of O|S are a kind of O')
teach('say','type','S is not a kind of O',False)
teach('ask','about','what does S mean|what do S mean')
teach('say','be','S looks O|S look O')
teach('ask','place','where can i find S')

verbs = {}
def conjugate(word):
    if word=='have':return 'has'
    if word.endswith(('sh','ch','ss','x','o')):return word+'es'
    if word.endswith('y') and word[-2] not in 'aeiou':return word[:-1]+'ies'
    return word+'s'
for word in """need eat drink like love hate prefer have own play carry enjoy speak read
write know want see buy make use collect grow find learn study teach help build drive
ride watch wear hold contain visit work bring keep chase catch hunt produce require
breathe give get take avoid remember sell paint orbit study build design invent admire choose feed wash protect
repair plant draw sleep follow understand cook pick deliver share practice practise
recognise recognize support include fear trust respect miss meet taste smell hear try""".split():
    verbs[word]=conjugate(word)
verbs.update({'belong to':'belongs to','work at':'works at','work in':'works in','go to':'goes to',
              'listen to':'listens to','look after':'looks after','come from':'comes from',
              'care for':'cares for','play with':'plays with','travel to':'travels to',
              'look for':'looks for','live near':'lives near','stay in':'stays in'})
data={'patterns':lessons,'verbs':verbs}
if __name__=='__main__':
    print(len(lessons),'constructions',len(verbs),'verbs')
    Path(__file__).with_name('course.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
