import { useState } from 'react';
import { ArrowRight, Check, RefreshCw, X } from 'lucide-react';
import { useSaved } from '../storage';
import { MathText } from './MathText';
import { questions } from '../questions';

export function Practice() {
  const [topic, setTopic] = useSaved('topic', 0);
  const [attempts, store, saved] = useSaved<
    Record<number, { index: number; answers: Record<number, number> }>
  >('attempts', {});
  const progress = attempts[topic] ?? { index: 0, answers: {} };
  const save = (value: typeof progress) => store({ ...attempts, [topic]: value });
  const [choice, choose] = useState(-1);
  const { index, answers } = progress;
  const unit = questions[topic];
  const q = unit.items[index];
  const score = unit.items.filter((item, i) => answers[i] === item[2]).length;
  const graded = answers[index] !== undefined;
  function start(i: number) {
    choose(-1);
    if (topic === i) save({ index: 0, answers: {} });
    else setTopic(i);
  }
  return (
    <section className="practice studio-scroll">
      <div className="quiz-head">
        <h2>Luyện tập Toán 11</h2>
        <button className="link" onClick={() => start(topic)}>
          <RefreshCw />
          Làm lại
        </button>
      </div>
      <div className="topics">
        {questions.map((group, i) => (
          <button
            key={group.name}
            aria-pressed={i === topic}
            onClick={() => {
              if (i !== topic) start(i);
            }}
          >
            {group.name}
          </button>
        ))}
      </div>
      <div className="exercise">
        {!saved && <p>Tiến độ chỉ có trong phiên này.</p>}
        <div className="heading">
          <b>{unit.name}</b>
          <span>
            {score} / {unit.items.length} câu đúng
          </span>
        </div>
        <progress aria-label="Số câu đã chấm" max={unit.items.length} value={Object.keys(answers).length} />
        {q ? (
          <>
            <p className="muted">
              Câu {index + 1} / {unit.items.length}
            </p>
            <MathText className="stem" text={q[0]} />
            <div className="choices">
              {q[1].map((a, i) => (
                <button
                  key={i}
                  disabled={graded}
                  className={
                    graded ? (i === q[2] ? 'correct' : i === answers[index] ? 'incorrect' : '') : ''
                  }
                  aria-pressed={(graded ? answers[index] : choice) === i}
                  onClick={() => choose(i)}
                >
                  <span>{String.fromCharCode(65 + i)}</span>
                  <MathText text={a} />
                  {graded && (i === q[2] ? <Check /> : i === answers[index] ? <X /> : null)}
                </button>
              ))}
            </div>
            {graded && (
              <div role="status">
                <strong>
                  {answers[index] === q[2]
                    ? 'Chính xác!'
                    : 'Đáp án đúng là ' + String.fromCharCode(65 + q[2]) + '.'}
                </strong>
                <MathText text={q[3]} />
              </div>
            )}
            <button
              className="primary"
              disabled={!graded && choice < 0}
              onClick={() => {
                if (graded) {
                  save({ ...progress, index: index + 1 });
                  choose(-1);
                } else save({ ...progress, answers: { ...answers, [index]: choice } });
              }}
            >
              {graded ? (index + 1 < unit.items.length ? 'Câu tiếp theo' : 'Xem kết quả') : 'Kiểm tra'}
              <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <h2>Hoàn thành chủ đề</h2>
            {unit.items.map((item, i) => (
              <div className="review" key={i}>
                <b>
                  Câu {i + 1} · {answers[i] === item[2] ? 'Đúng' : 'Cần ôn lại'}
                </b>
                <MathText text={item[0]} />
                <MathText text={item[3]} />
              </div>
            ))}
            <button className="primary" onClick={() => start((topic + 1) % questions.length)}>
              Chủ đề tiếp theo
              <ArrowRight />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
