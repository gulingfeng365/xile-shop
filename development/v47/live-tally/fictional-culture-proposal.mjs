// Conservative interpretation of explicit fictional policy clauses.
// The reader returns proposed effects, not an authority approval. Freeze only
// after a trusted approved review matches these exact effects and wording.
const no=/^(?:(?:禁止|全面禁止|取缔)(?:原耽文化|原耽作品)(?:创作与传播|的创作与传播|的创作和传播)?|禁止(?:创作与传播|创作和传播|出版与传播)原耽作品)$/u;
const permit=/^(?:取消(?:对)?(?:原耽文化|原耽作品)(?:的)?禁令|保护(?:原耽作品|原耽文化)(?:的)?(?:创作与传播|创作自由|创作和传播))$/u;
const an=(axis,change)=>Object.freeze({axis,change});
export function reviewFictionalCultureProposal(text){
 if(typeof text!=='string'||text.length>260||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(text))
   return {status:'invalid'};
 const clean=text.normalize('NFKC').trim();
 const wrapped=/^(?:是否同意|是否赞成|是否支持)(.+)[?？]$/u.exec(clean);
 const clause=(wrapped?.[1]??clean).replace(/[。.]$/u,'').trim();
 if(no.test(clause))return Object.freeze({status:'classified',topic:'danmei-cultural-expression',
   canonicalText:clause,effects:Object.freeze([an('cultureAccess',-2),an('expression',-2)])});
 if(permit.test(clause))return Object.freeze({status:'classified',topic:'danmei-cultural-expression',
   canonicalText:clause,effects:Object.freeze([an('cultureAccess',2),an('expression',2)])});
 return {status:'review',reason:'目标、范围或是否实施未有可核对的明确条款'};
}
