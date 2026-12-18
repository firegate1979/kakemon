import { useState } from 'react';
import { stageOf } from '../data/stages';
import type { IslandReplay } from '../engine/islandReplay';
import { SUGOROKU_FORK_NODE, SUGOROKU_MAP, type SugorokuBranch } from '../engine/quest';
import { questionSymbol } from '../engine/sansu';
import { inverseDiv, inverseMul, promptCue, shownChoice } from '../engine/zpd';
import { useGame } from '../store/gameStore';

export function IslandReplayScreen({replay:p}:{replay:IslandReplay}) {
  const [branch,setBranch]=useState<SugorokuBranch>('safe');
  const answer=useGame(s=>s.answerReplay),go=useGame(s=>s.go), q=p.question;
  const node=SUGOROKU_MAP[p.node];
  return <main className="screen" style={{background:'#24244b',color:'white',display:'grid',placeItems:'center',padding:'3%'}}>
    <section className="dialog" style={{width:'min(100%, 620px)',textAlign:'center',color:'#302149'}} aria-label="しまのれんしゅう">
      <h1>{stageOf(p.dan).name}・れんしゅう</h1>
      <p>ひとまわりしてみよう。メダルや クリアきろくは かわらないよ。</p>
      <p aria-live="polite">{p.done ? 'ぬしに せいかい！ れんしゅう かんりょう！' :
        (p.steps ? '🎲 '+p.steps+'！　' : '')+'いま '+node.step+' / 14 マス'+([0,5,10,14].includes(node.step) ? '　'+node.label : '')}</p>
      <progress aria-label="ゴールまで" value={node.step} max={14}/>
      {!p.done && <>
        {p.node===SUGOROKU_FORK_NODE && <label>つぎの みち
          <select value={branch} onChange={e=>setBranch(e.target.value as SugorokuBranch)}>
            <option value="safe">あんしん</option><option value="bold">チャレンジ</option>
          </select></label>}
        <p>{promptCue(q) ?? '？に はいる かずは？'}</p>
        <h2>{inverseMul(q) ? q.a+' × ？ = '+q.answer : inverseDiv(q) ? q.b+' × ？ = '+q.a : q.a+' '+questionSymbol(q.op)+' '+q.b+' = ？'}</h2>
        <div className="dialog-buttons">{q.choices.map(c=><button key={c} className="btn btn-primary" onClick={()=>answer(p.turn,c,branch)}>{shownChoice(q,c)}</button>)}</div>
        {p.missed && <p role="status">もういちど。{q.op==='div' ? 'おなじかずに わけてみよう。' : q.op==='add' ? 'まとまりに わけて たそう。' : q.op==='sub' ? '10のたば と ばら を わけてみよう。' : q.a+'ずつ '+q.b+'かい かぞえてみよう。'}</p>}
      </>}
      <button className="btn btn-small" onClick={()=>go('map')}>しまえらびに もどる</button>
    </section>
  </main>;
}
