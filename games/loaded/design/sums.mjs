// Arithmetic behind the numbers in GAME.md. Not game code: exact odds of the hand, worked out by going back from the last throw.
// Rule: 5 dice, 3 throws, keep what you like; a 1 is a rat and sticks; 3 rats bust. Score = pips x biggest group of equal faces.
const N=5, S=7**N, pow=[...Array(N)].map((_,i)=>7**i);
const fair=[0,1,1,1,1,1,1].map(x=>x/6);
const die=(w,pips=[0,1,2,3,4,5,6])=>{const t=w.reduce((a,b)=>a+b);return{p:[0,...w.map(x=>x/t)],pips}};
export const D={fair:die([1,1,1,1,1,1]),
 lead:die([.5,1,1,1,1,2.5]),            // lead under the 1
 filed:die([.6,.6,.6,1.4,1.4,1.4]),      // corner filed: high side
 norat:die([1,1,1,1,1,1],[0,2,2,3,4,5,6]), // the 1 repainted to a 2
 three6:die([1,1,1,1,1,1],[0,6,2,3,4,6,6]), // three sixes
 seven:die([.5,1,1,1,1,2.5],[0,7,2,3,4,5,7])};
const digits=[...Array(S)].map((_,s)=>{const d=[];for(let i=0;i<N;i++){d.push(s%7);s=Math.floor(s/7)}return d}); // 0 = to be thrown
function score(pp){let r=0,sum=0,c={};for(const x of pp){sum+=x;if(x===1)r++;else c[x]=(c[x]||0)+1}return r>=3?0:sum*Math.max(1,...Object.values(c))}
export function solve(set,g,{tip=false,throws=3}={}){
 const pip=s=>digits[s].map((f,i)=>set[i].pips[f]);
 const full=digits.map(d=>d.every(x=>x>0));
 const sc=new Float64Array(S);for(let s=0;s<S;s++)if(full[s])sc[s]=score(pip(s));
 let V=new Float64Array(S);
 for(let s=0;s<S;s++)if(full[s]){V[s]=g(sc[s]);if(tip&&pip(s).filter(x=>x===1).length<3)for(let i=0;i<N;i++)for(let f=1;f<=6;f++){const o=digits[s][i];if(f!==o&&f!==7-o)V[s]=Math.max(V[s],g(sc[s+(f-o)*pow[i]]))}}
 for(let k=0;k<throws;k++){
  const E=V.slice();
  for(let i=0;i<N;i++)for(let s=0;s<S;s++)if(digits[s][i]===0&&digits[s].slice(i+1).every(x=>x>0)){} // order handled below
  // fill unknown dice from the state with fewest unknowns
  for(const s of order)if(!full[s]){const i=digits[s].indexOf(0);let e=0;for(let f=1;f<=6;f++)e+=set[i].p[f]*E[s+f*pow[i]];E[s]=e}
  if(k===throws-1)return E[0];
  const W=new Float64Array(S);
  for(let s=0;s<S;s++)if(full[s]){const pp=pip(s);let b=V[s];if(pp.filter(x=>x===1).length<3)for(let m=1;m<32;m++){let t=s,ok=true;for(let i=0;i<N;i++)if(m>>i&1){if(pp[i]===1){ok=false;break}t-=digits[s][i]*pow[i]}if(ok&&E[t]>b)b=E[t]}W[s]=b}
  V=W}
}
const order=[...Array(S).keys()].sort((a,b)=>digits[a].filter(x=>!x).length-digits[b].filter(x=>!x).length);
const f5=Array(5).fill(D.fair), mix=(n,k)=>[...Array(k).fill(D[n]),...Array(5-k).fill(D.fair)];
// rival second: P(rival beats t); ties are half

const beat={};for(let t=0;t<=250;t++)beat[t]=solve(f5,x=>x>t?1:x===t?.5:0); // rival throws second; a tie counts as half

const race=(p,m)=>{const M=Array.from({length:m+1},()=>Array(m+1).fill(0));for(let a=0;a<=m;a++)for(let b=0;b<=m;b++)M[a][b]=b===0&&a>0?1:a===0?0:p*M[a][b-1]+(1-p)*M[a-1][b];return M[m][m]};
const row=(name,set,o)=>{const ev=solve(set,x=>x,o),win=solve(set,x=>1-beat[x],o);console.log(name.padEnd(34),'mean',ev.toFixed(1).padStart(6),' hand won',(win*100).toFixed(0)+'%',' duel of 5',(race(win,5)*100).toFixed(0)+'%')};
console.log('you throw first, rival honest and perfect');
row('honest',f5);row('honest + 1 tip every hand',f5,{tip:true});
for(const n of ['lead','filed','norat','three6','seven'])for(const k of [1,2,3,5])row(k+' x '+n,mix(n,k));
row('3 x three6 + tip',mix('three6',3),{tip:true});
console.log('honest hand: P(0)=',(1-solve(f5,x=>x>0?1:0)).toFixed(3),' P(>=60)=',solve(f5,x=>x>=60?1:0).toFixed(3),' P(>=100)=',solve(f5,x=>x>=100?1:0).toFixed(3),' five sixes=',solve(f5,x=>x>=150?1:0).toFixed(4));
// mean-chasing player: bust rate, by a tiny penalty trick
const e=1e-6,a=solve(f5,x=>x),b=solve(f5,x=>x+(x===0?-e*1e3:0));console.log('bust rate when chasing the best mean',((a-b)/(e*1e3)).toFixed(3));
