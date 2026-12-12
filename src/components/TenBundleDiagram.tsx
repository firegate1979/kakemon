import { useState } from 'react';
import type { Question } from '../engine/types';

function Bundles({ tens, ones, crossedTens = 0, crossedOnes = 0 }: {
  tens: number;
  ones: number;
  crossedTens?: number;
  crossedOnes?: number;
}) {
  return (
    <div className="ten-bundles" role="img" aria-label={`10のたば ${tens - crossedTens}ほん、ばら ${ones - crossedOnes}こ`}>
      <div className="ten-rods" aria-hidden="true">
        {Array.from({ length: tens }, (_, i) => <i key={i} className={i >= tens - crossedTens ? 'crossed' : ''} />)}
      </div>
      <div className="ten-ones" aria-hidden="true">
        {Array.from({ length: ones }, (_, i) => <i key={i} className={i >= ones - crossedOnes ? 'crossed' : ''} />)}
      </div>
    </div>
  );
}

export function TenBundleDiagram({ question, dan, reveal = false }: { question: Question; dan: number; reveal?: boolean }) {
  const [step, setStep] = useState(0);
  const { a, b, answer } = question;
  const adding = question.op === 'add';
  const at = Math.floor(a / 10), bt = Math.floor(b / 10);
  const ao = a % 10, bo = b % 10;
  const regroup = adding ? ao + bo >= 10 : ao < bo;
  const maxStep = regroup ? 2 : 1;
  const bridge = adding && question.level === 0 && dan >= 11 && dan <= 19 && a % 10 === 0 && b === (dan - 10) * at;
  const regrouped = regroup && step === maxStep;
  const message = step === 0
    ? adding ? '2つの かずを あわせよう' : '上の かずから 下の かずを ひこう'
    : regrouped
      ? adding ? 'ばら10こが たば1ほんに！' : 'たば1ほんが ばら10こに！'
      : adding ? 'たばと ばらを それぞれ あわせよう' : regroup ? 'ひく ばらが たりないよ' : 'とりのぞく たばと ばらを みよう';

  return (
    <div className="ten-diagram">
      {bridge && <span className="ten-bridge">{dan}×{at} を {a}+{b} に わけたよ</span>}
      <div key={step} className="ten-model">
        {step === 0 ? (
          <>
            <Bundles tens={at} ones={ao} />
            <Bundles tens={bt} ones={bo} />
          </>
        ) : adding ? (
          <Bundles tens={at + bt + Number(regrouped)} ones={ao + bo - (regrouped ? 10 : 0)} />
        ) : (
          <Bundles
            tens={at - Number(regrouped)}
            ones={ao + (regrouped ? 10 : 0)}
            crossedTens={bt}
            crossedOnes={regroup && !regrouped ? 0 : bo}
          />
        )}
      </div>
      <p className="hint-caption" aria-live="polite">{message}{reveal && <> <b>{answer}</b> だよ！</>}</p>
      <button className="btn btn-small" onClick={() => setStep((current) => current === maxStep ? 0 : current + 1)}>
        {step === maxStep ? 'もういちど' : 'つぎの ず'}
      </button>
    </div>
  );
}
