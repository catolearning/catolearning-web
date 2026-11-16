import Link from 'next/link';
import type { ReactNode } from 'react';
import styles from './CheckoutFaq.module.css';

// The questions people have right before paying. Answers must match the
// refund policy and terms pages.
const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: 'When do I get access?',
    answer: (
      <>
        Straight away. As soon as your payment goes through, the course appears under <Link href="/my-enrollments">My learning</Link>.
      </>
    ),
  },
  {
    question: 'Money was debited but I don’t have the course. What now?',
    answer: (
      <>
        Payments confirmed by Razorpay are added to your account automatically, even if you closed the page, usually within a few minutes. If it&apos;s still missing
        after an hour, <Link href="/contact">contact us</Link> with your payment details.
      </>
    ),
  },
  {
    question: 'How long can I watch the course?',
    answer: 'There’s no time limit: watch at your own pace, as often as you like, for as long as the course is offered on catolearning.',
  },
  {
    question: 'Which payment methods can I use?',
    answer: 'UPI, debit and credit cards, and netbanking, all through Razorpay. You can switch method in the payment window.',
  },
  {
    question: 'Can I get a refund?',
    answer: (
      <>
        All purchases are final, except for payment errors such as being charged twice. See our <Link href="/refund-policy">refund policy</Link>.
      </>
    ),
  },
];

export default function CheckoutFaq() {
  return (
    <section className={styles.faq} aria-labelledby="checkout-faq">
      <h2 id="checkout-faq" className={styles.heading}>
        Common questions
      </h2>
      {QUESTIONS.map(({ question, answer }) => (
        <details key={question} className={styles.item}>
          <summary className={styles.question}>{question}</summary>
          <p className={styles.answer}>{answer}</p>
        </details>
      ))}
    </section>
  );
}
