import Link from 'next/link';
import type { ReactNode } from 'react';
import styles from './CheckoutFaq.module.css';

// What's being bought decides two answers: when it opens and how long it lasts.
export type FaqProduct =
  | { kind: 'course'; validityMonths: number | null }
  | { kind: 'bundle' }
  | { kind: 'testSeries' }
  | { kind: 'liveSeries' }
  | { kind: 'studyMaterial' };

const myLearning = <Link href="/my-enrollments">My learning</Link>;

function access(product: FaqProduct): ReactNode {
  switch (product.kind) {
    case 'course':
    case 'bundle':
      return <>Straight away. As soon as your payment goes through, {product.kind === 'bundle' ? 'every course in it appears' : 'the course appears'} under {myLearning}.</>;
    case 'testSeries':
      return <>Straight away. Every test in the series opens as soon as your payment goes through, on the series page and under {myLearning}.</>;
    case 'liveSeries':
      return <>As soon as your payment goes through, you can join each live test from its start time. The schedule is on the series page and under {myLearning}.</>;
    case 'studyMaterial':
      return <>Straight away. Every PDF in it opens to read on the site as soon as your payment goes through, from its page or under {myLearning}.</>;
  }
}

// Must match what the server grants: course validity (validity.ts), series and materials with no end date.
function duration(product: FaqProduct): { question: string; answer: string } {
  switch (product.kind) {
    case 'course':
      return {
        question: 'How long can I watch the course?',
        answer: product.validityMonths
          ? `For ${product.validityMonths} month${product.validityMonths === 1 ? '' : 's'} from the day you pay, as often as you like. You can renew it afterwards.`
          : 'There’s no end date on your access: watch at your own pace, as often as you like, for as long as the course is offered on catolearning.',
      };
    case 'bundle':
      return { question: 'How long can I watch the courses?', answer: 'Each course keeps its own access period, shown on its course page. Those without one have no end date.' };
    case 'testSeries':
      return { question: 'How long can I use the series?', answer: 'For as long as it’s offered on catolearning, including any tests added to it later. Retake tests as often as you like.' };
    case 'liveSeries':
      return { question: 'What if I miss a live test?', answer: 'Entry stays open for a while after each start, but late joiners lose the minutes they missed. Once a live test ends, you can take its paper as practice.' };
    case 'studyMaterial':
      return { question: 'Can I download the PDFs?', answer: 'No, they’re read on the site, on any device you sign in on, for as long as the material is offered on catolearning.' };
  }
}

// The questions people have right before paying. Answers must match the
// refund policy and terms pages, and what the product really gives.
export default function CheckoutFaq({ product }: { product: FaqProduct }) {
  const time = duration(product);
  const questions: { question: string; answer: ReactNode }[] = [
    { question: 'When do I get access?', answer: access(product) },
    {
      question: 'Money was debited but my purchase isn’t showing. What now?',
      answer: (
        <>
          Payments confirmed by Razorpay are added to your account automatically, even if you closed the page, usually within a few minutes. If it&apos;s still missing
          after an hour, <Link href="/contact">contact us</Link> with your payment details.
        </>
      ),
    },
    time,
    { question: 'Which payment methods can I use?', answer: 'UPI, debit and credit cards, and netbanking, all through Razorpay. You can switch method in the payment window.' },
    {
      question: 'Can I get a refund?',
      answer: (
        <>
          All purchases are final, except for payment errors such as being charged twice. See our <Link href="/refund-policy">refund policy</Link>.
        </>
      ),
    },
  ];

  return (
    <section className={styles.faq} aria-labelledby="checkout-faq">
      <h2 id="checkout-faq" className={styles.heading}>
        Common questions
      </h2>
      {questions.map(({ question, answer }) => (
        <details key={question} className={styles.item}>
          <summary className={styles.question}>{question}</summary>
          <p className={styles.answer}>{answer}</p>
        </details>
      ))}
    </section>
  );
}
