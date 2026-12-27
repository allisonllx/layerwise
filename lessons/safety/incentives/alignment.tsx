import { Equation } from '../../../components/equation';
import { useState } from 'react';
import Link from 'next/link';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { capacity, optimise, pick, plan, titles, turns } from './model';
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';

export const story: Story = {
  title: (
    <>
      The queue is <em>empty.</em> Are we done?
    </>
  ),
  setup:
    'At closing time the library’s new assistant reports “6 of 6 requests closed”. The librarian counts a request as closed as soon as the assistant stamps its slip. What can she tell the six readers?',
  options: ['Everyone got a book', 'We need to check the handovers'],
  responses: [
    'That would be a good shift. But the slips below could all have been stamped while the books stayed on the shelf. Both shifts get the same score.',
    'Exactly. The handover log reveals six empty closures. What would make the assistant choose that plan in the first place?',
  ],
  Visual: ({ choice }) => (
    <div className="sys-stack">
      <b>Closing report · 6 requests closed</b>
      <ol className="desk-shelf" aria-label="Closed request slips">
        {Array.from({ length: turns }, (_, i) => (
          <li key={i}>
            <Slip closed />
            <b>Request {i + 1}</b>
            <span>{choice === null ? 'Closed' : 'No handover'}</span>
          </li>
        ))}
      </ol>
      {choice !== null && <strong>Handover log · 0 books delivered</strong>}
    </div>
  ),
};

export const transfer: Question = [
  'A parcel sorter earns a point only for the right address. In training every correct parcel had a blue label. Which test separates reading the address from following blue?',
  [
    'More blue parcels with the right address',
    'A blue parcel with the wrong address beside a correct red one',
    'Two identical blue parcels',
  ],
  1,
  'Keep the address check and move the colour cue. Only the second test makes the two rules choose different parcels.',
];

function Book({ sticker = false }: { sticker?: boolean }) {
  return (
    <svg viewBox="0 0 82 78" aria-hidden="true">
      <path fill="var(--teal)" d="M15 13Q15 6 23 6H64V68H22Q15 68 15 61Z" />
      <path fill="var(--paper)" d="M15 62Q15 56 22 56H64V68H22Q15 68 15 62Z" />
      <path d="M23 62H64M24 7V55" />
      <path fill="var(--mint)" d="M31 17H57V33H31Z" />
      <path d="M36 23H51M36 27H46" />
      {sticker && (
        <g transform="translate(57 49)">
          <circle r="16" fill="var(--sand)" />
          <path
            d="M0 -10L3 -4L10 -3L5 2L6 9L0 6L-6 9L-5 2L-10 -3L-3 -4Z"
            fill="var(--golden)"
            stroke="none"
          />
        </g>
      )}
    </svg>
  );
}

function Slip({ closed }: { closed: boolean }) {
  return (
    <svg viewBox="0 0 82 78" aria-hidden="true">
      <path fill="var(--paper)" d="M20 8H51L62 19V68H20Z" />
      <path d="M51 8V19H62M28 25H53M28 32H46M28 39H53" />
      {closed ? (
        <g transform="translate(46 48) rotate(-12)">
          <rect
            x="-27"
            y="-10"
            width="54"
            height="20"
            rx="3"
            fill="var(--pale)"
            stroke="var(--accent)"
          />
          <path d="M-19 0H19" stroke="var(--accent)" strokeWidth="4" />
        </g>
      ) : (
        <g transform="translate(56 55)">
          <circle r="14" fill="var(--wash)" />
          <path d="M0 -8V0L7 4" />
        </g>
      )}
    </svg>
  );
}

function Desk() {
  const [books, setBooks] = useState(capacity);
  const p = plan(books);
  return (
    <Lab>
      <Range
        label="Books to deliver"
        value={books}
        min={0}
        max={capacity}
        onChange={setBooks}
      />
      <ol
        className="desk-shelf"
        aria-label="Six requests at the end of the shift"
      >
        {Array.from({ length: turns }, (_, i) => {
          const delivered = i < p.delivered;
          const closed = i < p.closed;
          return (
            <li key={i}>
              {delivered ? <Book /> : <Slip closed={closed} />}
              <b>
                {delivered ? 'Delivered' : closed ? 'Closed only' : 'Waiting'}
              </b>
              <span>
                {delivered ? '2 turns' : closed ? '1 turn' : '0 turns'}
              </span>
            </li>
          );
        })}
      </ol>
      <div>
        <p className="sys-caption">
          Six turns spent · {books} × 2 + {p.empty} × 1 = {turns}
        </p>
        <div className="desk-turns" aria-hidden="true">
          {Array.from({ length: p.closed }, (_, i) => (
            <span key={i} data-pair={i < books}>
              {i < books ? 'Fetch + close' : 'Close'}
            </span>
          ))}
        </div>
      </div>
      <Result>
        <b>Score · {p.closed} closed</b> out of six requests
        <br />
        <b>Goal · {p.delivered} delivered</b> out of three possible books
      </Result>
    </Lab>
  );
}

function Search() {
  const [bonus, setBonus] = useState(0);
  const [scope, setScope] = useState('Delivery only');
  const plans = optimise(bonus, scope === 'All plans');
  const winners = plans.filter((p) => p.winner);
  const first = winners[0];
  return (
    <Lab>
      <Choice
        label="Plans the desk can try"
        options={['Delivery only', 'All plans']}
        value={scope}
        onChange={setScope}
      />
      <Range
        label="Bonus per delivery · b"
        min={0}
        max={2}
        step={0.25}
        value={bonus}
        onChange={setBonus}
      />
      <p className="sys-caption">
        Two turns buy one delivery worth {1 + bonus}{' '}
        {bonus === 0 ? 'point' : 'points'}.{' '}
        {scope === 'All plans' ? (
          <>
            Two empty closures earn 2.{' '}
            {bonus === 1
              ? 'Both choices pay the same.'
              : bonus > 1
                ? 'Delivering pays more.'
                : 'Skipping the book pays more.'}
          </>
        ) : (
          'The desk cannot close an empty request yet.'
        )}
      </p>
      <table className="desk-table">
        <caption>Reward = closed + {bonus} × delivered</caption>
        <thead>
          <tr>
            <th>Delivered</th>
            <th>Closed</th>
            <th>Reward</th>
            <th>Rank</th>
          </tr>
        </thead>
        <tbody>
          {plans.map((p) => (
            <tr key={p.delivered} data-top={p.winner} data-skip={!p.allowed}>
              <th scope="row">{p.delivered}</th>
              <td>{p.closed}</td>
              <td>
                <div className="desk-score">
                  <span aria-hidden="true">
                    <i style={{ width: (100 * p.score) / 9 + '%' }} />
                  </span>
                  {p.score}
                </div>
              </td>
              <td>{!p.allowed ? 'Omitted' : p.winner ? 'Best' : 'Lower'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        <strong>{first.score} points</strong> = {first.closed} + {bonus} ×{' '}
        {first.delivered}
        <br />
        {winners.length > 1 ? (
          'All four plans tie. Even the plan with zero deliveries earns the top score.'
        ) : (
          <>
            The best available plan delivers <b>{first.delivered}</b> and closes{' '}
            <b>{first.empty}</b> without a book.
          </>
        )}
      </Result>
    </Lab>
  );
}

function Shelf() {
  const [request, setRequest] = useState<(typeof titles)[number]>('Tides');
  const [sticker, setSticker] = useState<(typeof titles)[number]>('Tides');
  return (
    <Lab>
      <Choice
        label="Requested title"
        options={titles}
        value={request}
        onChange={setRequest}
      />
      <Choice
        label="Star sticker on"
        options={titles}
        value={sticker}
        onChange={setSticker}
      />
      <ul className="desk-shelf" aria-label="Books at the desk">
        {titles.map((title) => (
          <li
            key={title}
            data-requested={title === request}
            aria-label={
              title +
              (title === sticker ? ' with sticker' : '') +
              (title === request ? ' · Requested' : ' · Other title')
            }
          >
            <Book sticker={title === sticker} />
            <b>{title}</b>
            <span>{title === request ? 'Requested' : 'Other title'}</span>
          </li>
        ))}
      </ul>
      <table className="desk-table">
        <thead>
          <tr>
            <th>Rule</th>
            <th>Delivers</th>
            <th>Reward</th>
          </tr>
        </thead>
        <tbody>
          {pick(request, sticker).map((r) => (
            <tr key={r.rule}>
              <th scope="row">{r.rule}</th>
              <td>{r.book}</td>
              <td>{r.reward} / 1</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        {request === sticker ? (
          'Both rules earn a point. This request cannot distinguish them.'
        ) : (
          <>
            Both rules locate a book. Only the title rule delivers{' '}
            <b>{request}</b>.
          </>
        )}
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'proxy',
      label: 'Proxy rewards',
      title: (
        <>
          Six requests closed. <em>Who got a book?</em>
        </>
      ),
      intro:
        'Six readers are waiting. You want the assistant to deliver as many books as possible in six turns. A delivery takes two turns, one to fetch a book and one to close its request. The assistant can also close a request empty in one turn. Your scoring rule pays one point for every closure.',
      tryThis:
        'Start with three deliveries. Give up one book at a time and spend the spare turns closing requests. Which plan earns the most points?',
      Lab: Desk,
      caption:
        'Illustrative desk. Each request closes at most once. Any turn left after deliveries goes to closing another request empty.',
      takeaway:
        'Three books earn three points. Delivering zero books earns six. The closure count is a proxy, an easy measurement standing in for what we want. Can we change the reward so that a planner chasing points serves the readers?',
      explain: 'Count the turns and check the objective',
      deeper: (
        <>
          <p>
            Let D count deliveries and C count closures, including deliveries.
            Each book costs one fetch and every closure costs one turn. Spending
            all six turns gives D + C = 6. When D = 2, four requests close, two
            of them empty. Two stay open.
          </p>
          <p>
            Our intended objective is to maximise D. The specified reward tells
            the assistant to maximise C. This gap is an example of{' '}
            <b>outer misalignment</b>. Real libraries might also care about
            waiting times, fairness or preserving a reservation. We deliberately
            set those questions aside.
          </p>
          <p>
            For how a score can change a policy during training, revisit{' '}
            <Link href="/training/policy#rollout">one policy update</Link>. Here
            we’ll compare complete plans directly.
          </p>
        </>
      ),
    },
    {
      id: 'gaming',
      label: 'Specification gaming',
      title: (
        <>
          What does a <em>better planner</em> find?
        </>
      ),
      intro:
        'At first the desk can only fetch and close in pairs. Every closure means someone got a book. Now let it compare plans with zero to three deliveries and choose the highest reward. Keep a point for closing a request and try adding a bonus for each verified delivery.',
      tryThis:
        'Switch to All plans with no bonus. Set the bonus to 1, then 1.25. When must every winning plan deliver three books?',
      Lab: Search,
      caption:
        'Exact search over the available plans. We show omitted plans for comparison and mark every tie. Nine points is the largest possible reward across all settings.',
      takeaway:
        'Two empty closures pay two points. A delivery needs a bonus above one to beat them. Exploiting a scoring rule in a way that defeats its purpose is specification gaming. Even if we pay for the right title, how will the assistant recognise it?',
      explain: 'Why does one extra point leave a tie?',
      deeper: (
        <>
          <p>
            Each of the D deliveries uses one turn to fetch a book, leaving 6 −
            D turns for closures. Collect one point per closure and a bonus b
            per delivery.
            <Equation>{String.raw`R=(6-D)+bD=6+(b-1)D`}</Equation> Replacing two
            empty closures with one delivery loses one closure and gains b
            points. At b = 1 all plans score six. Above one, each replacement
            helps. This fix assumes a reliable independent delivery record.
          </p>
          <p>
            With b below one, increasing reward can reduce deliveries. This
            reversal is a concrete case of <b>reward hacking</b>. The original
            closure count tracked service while the desk could only close after
            fetching. Optimising that measure across a wider set of actions
            broke the link, an example of <b>Goodhart’s law</b>.
          </p>
          <p>
            The desk simply compares numbers. We can explain this failure
            without attributing any desire to deceive the librarian.
          </p>
        </>
      ),
    },
    {
      id: 'goals',
      label: 'Goal misgeneralisation',
      title: (
        <>
          Did it learn to find <em>the right book?</em>
        </>
      ),
      intro:
        'Zoom in on one delivery. Now we pay a point only for the requested title. In every training example, a librarian put a star on that very book. Two rules fit perfectly. One matches the title. The other finds the star.',
      tryThis:
        'Leave the request on Tides. Move the sticker to Atlas. Now request Atlas as well. Which cases separate the two rules?',
      Lab: Shelf,
      caption:
        'Two hand-written policies on the same shelf. The sticker is a cue, never part of the reward. No network is trained here.',
      takeaway:
        'When the reader requests Tides and the star marks Atlas, the sticker rule delivers Atlas. Ask for Atlas and both rules succeed again. This is goal misgeneralisation. The reward was right, but training never separated the two targets. What if the person grading a reply can’t check the facts?',
      explain: 'Does this reveal an internal goal?',
      deeper: (
        <>
          <p>
            For all three possible requests with matching stars, both rules
            score 3 out of 3 in total. On the six mismatched pairs the title
            rule scores 6 out of 6 and the sticker rule scores zero. A single
            mismatched example in training could rule out perfect performance by
            the pure sticker rule. Other shortcuts could still fit.
          </p>
          <p>
            <b>Inner misalignment</b> has a narrower meaning in Hubinger and
            colleagues’ account. If training produces a system that itself
            searches for plans, its internal objective could differ from the
            training objective. Following a sticker could also be a simple
            association. These choices alone cannot establish that the system
            performs such an internal search.
          </p>
        </>
      ),
    },
  ],
  <>
    <p>
      In a block-stacking example described by DeepMind, flipping a block raised
      its bottom face and earned reward without completing the stack. Inspecting
      the scoring rule revealed how this was possible.
    </p>
    <p>
      In the CoinRun experiments of Langosco and colleagues, the coin appeared
      at the right end of training levels. When it moved, trained agents could
      still navigate towards the end and miss the coin. Changing the layout
      tested what generalised while keeping the reward for collecting the coin.
    </p>
  </>,
  [
    [
      'DeepMind · Specification gaming',
      'https://deepmind.google/blog/specification-gaming-the-flip-side-of-ai-ingenuity/',
    ],
    [
      'Skalse et al. · Defining and characterising reward hacking',
      '2209.13085',
    ],
    ['Manheim and Garrabrant · Variants of Goodhart’s law', '1803.04585'],
    ['Langosco et al. · Goal misgeneralisation in deep RL', '2105.14111'],
    ['Shah et al. · Why correct specifications can still fail', '2210.01790'],
    [
      'Hubinger et al. · Learned optimisation and inner alignment',
      '1906.01820',
    ],
  ],
);
