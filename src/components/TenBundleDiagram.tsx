import { useState } from 'react';
import type { Question } from '../engine/types';

function Bundles({ tens, ones, hundreds = 0, crossedTens = 0, crossedOnes = 0 }: {
  tens: number;
  ones: number;
  hundreds?: number;
  crossedTens?: number;
  crossedOnes?: number;
}) {
  return (
    <div className="ten-bundles" role="img" aria-label={`${hundreds ? `100のおおたば ${hundreds}こ、` : ''}10のたば ${tens - crossedTens}ほん、ばら ${ones - crossedOnes}こ`}>
      <div className="ten-rods" aria-hidden="true">
        {Array.from({ length: hundreds }, (_, i) => (
          <span className="hundred-bundle" key={i}>
            {Array.from({ length: 10 }, (_, j) => <i key={j} />)}
          </span>
        ))}
        {Array.from({ length: tens }, (_, i) => <i key={i} className={i >= tens - crossedTens ? 'crossed' : ''} />)}
      </div>
      <div className="ten-ones" aria-hidden="true">
        {Array.from({ length: ones }, (_, i) => <i key={i} className={i >= ones - crossedOnes ? 'crossed' : ''} />)}
      </div>
    </div>
  );
}

function TenFrame({ first, added = 0, removed = 0 }: { first: number; added?: number; removed?: number }) {
  return (
    <div className="ten-frame" role="img" aria-label={`10マス、ほうせき ${first}こ${added ? `、たす ${added}こ` : ''}${removed ? `、ひく ${removed}こ` : ''}`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} aria-hidden="true">
          {i < first + added && <i className={i >= first ? 'gem-added' : i >= first - removed ? 'gem-removed' : undefined} />}
        </span>
      ))}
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
  const frame = question.level === 0;
  const cherry = question.level === 1;
  const change = question.level === 5 && !adding && a === 100;
  const maxStep = frame ? 1 : regroup || cherry || change ? 2 : 1;
  const bridge = adding && question.level === 2 && dan >= 11 && dan <= 19 && a % 10 === 0 && b === (dan - 10) * at;
  const regrouped = regroup && step === maxStep;
  const message = step === 0
    ? adding ? '2つの かずを あわせよう' : '上の かずから 下の かずを ひこう'
    : regrouped
      ? adding ? 'ばら10こが たば1ほんに！' : 'たば1ほんが ばら10こに！'
      : adding ? 'たばと ばらを それぞれ あわせよう' : regroup ? 'ひく ばらが たりないよ' : 'とりのぞく たばと ばらを みよう';

  let model;
  let caption = message;
  if (frame) {
    model = <TenFrame first={a} added={step && adding ? b : 0} removed={step && !adding ? b : 0} />;
    caption = step
      ? adding ? 'ふえた ほうせきも かぞえよう' : 'のこった ほうせきを かぞえよう'
      : adding ? answer === 10 ? 'あと なんこで 10かな？' : `${b}こ ふやしてみよう` : `${b}こ とってみよう`;
  } else if (cherry) {
    const split = adding ? 10 - a : 10;
    const rest = adding ? b - split : ao;
    if (step === 0) {
      model = <TenFrame first={adding ? a : 10} />;
      caption = adding ? `${a} に いくつ たすと 10？` : `${a} は 10 と ${ao} に わけられるよ`;
    } else if (step === 1) {
      model = <div className="cherry-split">
        <span>{adding ? b : a}</span>
        <span>{split}</span><span>{rest}</span>
      </div>;
      caption = adding ? `${a} と ${split} を あわせて 10！` : `10 から ${b} を ひこう`;
    } else if (adding) {
      model = <Bundles tens={1} ones={rest} />;
      caption = `10のたば 1ほん と ばら ${rest}こ`;
    } else {
      model = <div className="cherry-remainder">
        <TenFrame first={10} removed={b} />
        <span aria-hidden="true">+</span>
        <TenFrame first={rest} />
      </div>;
      caption = `10 から ${b} を ひいた ${10 - b} と ${rest} を あわせよう`;
    }
  } else if (change) {
    model = step === 0 ? <Bundles hundreds={1} tens={0} ones={0} /> : (
      <Bundles tens={9} ones={10} crossedTens={step === 2 ? bt : 0} crossedOnes={step === 2 ? bo : 0} />
    );
    caption = step === 0 ? '100のおおたばから おつりを だそう'
      : step === 1 ? '10のたば 9ほん と ばら 10こに ほどこう'
        : `たば ${bt}ほん と ばら ${bo}こを ひいた のこりは？`;
  } else if (step === 0) {
    model = <>
      <Bundles hundreds={Math.floor(at / 10)} tens={at % 10} ones={ao} />
      <Bundles tens={bt} ones={bo} />
    </>;
  } else if (adding) {
    const tens = at + bt + Number(regrouped);
    model = <Bundles hundreds={regrouped ? Math.floor(tens / 10) : 0} tens={regrouped ? tens % 10 : tens} ones={ao + bo - (regrouped ? 10 : 0)} />;
    if (regrouped && tens >= 10) caption = 'ばら10こで たば1ほん、たば10ほんで おおたば1こ！';
  } else {
    const tens = at - Number(regrouped);
    const keepHundreds = tens >= 10 && tens % 10 >= bt;
    model = <Bundles
      hundreds={keepHundreds ? 1 : 0}
      tens={keepHundreds ? tens % 10 : tens}
      ones={ao + (regrouped ? 10 : 0)}
      crossedTens={bt}
      crossedOnes={regroup && !regrouped ? 0 : bo}
    />;
  }

  return (
    <div className="ten-diagram">
      {bridge && <span className="ten-bridge">{dan}×{at} を {a}+{b} に わけたよ</span>}
      <div key={step} className="ten-model">{model}</div>
      <p className="hint-caption" aria-live="polite">{caption}{reveal && <> <b>{answer}</b> だよ！</>}</p>
      <button className="btn btn-small" onClick={() => setStep((current) => current === maxStep ? 0 : current + 1)}>
        {step === maxStep ? 'もういちど' : 'つぎの ず'}
      </button>
    </div>
  );
}
