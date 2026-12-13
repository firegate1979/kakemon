import type { CSSProperties } from 'react';
import type { Question } from '../engine/types';

export function ShareDiagram({ question }: { question: Question }) {
  const { a: dividend, b: divisor, answer: quotient } = question;
  const remainder = question.remainder;
  const shared = divisor * quotient;
  return (
    <figure className={`share-diagram${remainder === undefined ? '' : ' share-remainder'}`}>
      <figcaption>{dividend}こを {divisor}この {remainder === undefined ? 'おさら' : 'たからばこ'}に わけよう</figcaption>
      <div className="share-trays" style={{ '--trays': Math.min(divisor, 5) } as CSSProperties} aria-hidden="true">
        {Array.from({ length: divisor }, (_, tray) => (
          <div className="share-tray" key={tray}>
            {Array.from({ length: quotient }, (_, block) => (
              <span className="share-block" key={block} style={{ animationDelay: `${(block * divisor + tray) * 12}ms` }} />
            ))}
          </div>
        ))}
      </div>
      {remainder !== undefined && <div className="share-pocket">
        <span>👜 あまりポケット</span>
        <div className="share-leftovers" aria-label={`${remainder}この ブロック`}>
          {Array.from({ length: remainder }, (_, i) => <span className="share-block" key={i}
            style={{ animationDelay: `${shared * 12 + 180 + i * 45}ms` }} />)}
        </div>
      </div>}
      <div className="share-bridge">
        <span>{divisor} × <b>[ {quotient} ]</b> ＝ {shared}</span>
        {remainder === undefined ? <>
          <span>だから</span>
          <span>{dividend} ÷ {divisor} ＝ <b>{quotient}</b> だよ！</span>
        </> : <>
          <span>のこりが [ {remainder} ]</span>
          <span>だから → <b>{quotient} あまり {remainder}！</b></span>
        </>}
      </div>
    </figure>
  );
}
