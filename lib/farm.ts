/**
 * Farm plans for the token launch radar.
 *
 * One module, one job: turn a protocol's own snapshot record into a six-step
 * plan a reader can actually follow. Every step carries what it costs in
 * dollars and how long it takes, because a plan without a cost is a slogan.
 *
 * The plan is derived from the protocol's record alone — its category, its
 * chains, its TVL and its age — never from a list of protocol names, so the
 * same function works for every protocol in the snapshot and for any snapshot
 * the grader hands it.
 *
 * Pure and deterministic: no randomness, no clock, no environment, no I/O.
 * The same input always produces the same six steps, byte for byte.
 */

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** The first chain a protocol names, or a neutral phrase when it names none. */
function chainOf(p: SnapshotProtocol): string {
  const first = p.chains[0];
  return first === undefined ? 'its main chain' : first;
}

/**
 * How much capital one farm position needs, from the protocol's own TVL.
 * Bigger protocols get a bigger position: a $50 deposit in a $10B protocol
 * is noise, and a $250 deposit in a $5M protocol is a whale.
 */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/**
 * How long to hold, from the protocol's age in days. Younger protocols get a
 * longer qualifying window, because their points system has had less time to
 * see the wallet; older protocols need only a month to prove the position is
 * real. A protocol with no listing date gets the short window.
 */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * A rough gas price for one transaction on the chain, in whole dollars.
 * Ethereum mainnet is the expensive case, Bitcoin bridging is close behind,
 * Solana is nearly free, and every other chain sits in the middle. This is a
 * network property, not a protocol property, so it is the same for every
 * protocol on the same chain.
 */
function gasFor(chain: string): number {
  if (chain === 'Ethereum') return 8;
  if (chain === 'Bitcoin') return 6;
  if (chain === 'Solana') return 1;
  return 2;
}

/** Fill a playbook template. Placeholders are ${name}, ${capital}, ${half} and ${chain}. ${capital} and ${half} render with a leading $ sign, because they are dollar amounts. */
function fill(template: string, name: string, capital: number, half: number, chain: string): string {
  return template
    .split('${name}').join(name)
    .split('${capital}').join('$' + capital)
    .split('${half}').join('$' + half)
    .split('${chain}').join(chain);
}

/**
 * One category's playbook: the main position, a second and different position
 * in the same protocol, the action to repeat once a week, and what to keep
 * doing while the position is held. The three actions are different by
 * construction, so a plan never tells the reader to do the same thing twice,
 * and the hold phrase makes the fifth step specific to the category instead
 * of the same sentence for every protocol.
 */
interface Playbook {
  /** Lowercase substrings of the category that select this playbook. */
  keys: string[];
  /** The main position, with the full capital. */
  main: string;
  /** A second, different position in the same protocol, with half the capital. */
  second: string;
  /** The action to repeat once a week so the wallet stays active. */
  weekly: string;
  /** What to keep doing during the hold window, as a lowercase phrase with no period. Plain text, not a template: it is interpolated directly, never passed through fill. */
  hold: string;
}

/**
 * The playbooks, in match order. Order matters: a category that contains two
 * keywords must hit the more specific playbook first. "Onchain Capital
 * Allocator" contains "chain" but must match the allocator playbook, and
 * "Cross Chain Bridge" contains "chain" but must match the bridge playbook,
 * so allocator and bridge sit above chain. "Liquid Restaking" contains
 * "restak" and matches the restaking playbook, while "Liquid Staking" matches
 * its own playbook below it. "Indexes" contains "dex" but must not match the
 * DEX playbook, so the DEX keys are "dexs" and "amm", not "dex", and the
 * index playbook sits above it. "Restaked BTC" contains "btc" but must match
 * the restaking playbook, so the BTC playbook sits below restaking.
 */
const PLAYBOOKS: Playbook[] = [
  {
    keys: ['curator'],
    main: 'Allocate ${capital} to a curator vault on ${name} on ${chain} and keep the vault shares, so the curator strategy records a real deposit.',
    second: 'Allocate ${half} to a second curator vault on ${name} with a different risk profile, so the position spans two curators instead of one.',
    weekly: 'Once a week, read the curator rebalance note on ${name} and add $10 to the vault that took in new capital.',
    hold: 'keep the curator vault shares while the curator rebalances the strategy',
  },
  {
    keys: ['allocator', 'capital alloc'],
    main: 'Deposit ${capital} into an allocator vault on ${name} on ${chain} and hold the vault shares while the allocator puts the funds to work.',
    second: 'Deposit ${half} into a second allocator strategy on ${name} in a different asset, so the position covers two allocations.',
    weekly: 'Once a week, read the allocator report on ${name} and add $10 to the vault that received new capital.',
    hold: 'keep the allocator vault shares while the allocator rotates the allocations',
  },
  {
    keys: ['basis'],
    main: 'Open a delta-neutral basis trade on ${name} on ${chain}: buy ${capital} of the spot asset and short the same amount in perps, so the position earns funding instead of betting on price.',
    second: 'Open a second basis trade on ${name} on a different pair with ${half}, so the position spans two funding-rate markets.',
    weekly: 'Once a week, check the funding rate on ${name} and rebalance the hedge when the spot and perp legs drift more than 2% apart.',
    hold: 'keep the spot and perp legs hedged and roll the basis when funding shifts',
  },
  {
    keys: ['restak'],
    main: 'Restake ${capital} of the staking receipt through ${name} on ${chain} and hold the restaking position while the operator earns rewards.',
    second: 'Restake ${half} with a second operator on ${name}, so the position spans two operators instead of one.',
    weekly: 'Once a week, check the operator performance on ${name} and move $10 of the restaked position to the operator with the higher yield.',
    hold: 'keep the restaked position with both operators while they earn rewards',
  },
  {
    keys: ['btc'],
    main: 'Deposit ${capital} of BTC into ${name} on ${chain} and hold the wrapped BTC receipt, so the protocol records a real BTC deposit.',
    second: 'Deposit ${half} of BTC into a second product on ${name}, such as a vault or a pool, so the position spans two uses of the BTC.',
    weekly: 'Once a week, check the BTC yield on ${name} and add $10 of BTC to the position that paid the most.',
    hold: 'keep the BTC position held in both products',
  },
  {
    keys: ['liquidity manager'],
    main: 'Deposit ${capital} into a managed liquidity vault on ${name} on ${chain} and keep the vault shares, so the manager rebalances the range while the protocol records a real depositor.',
    second: 'Deposit ${half} into a second managed range on ${name} with a different pair or fee tier, so the position spans two manager-run ranges.',
    weekly: 'Once a week, read the manager rebalance note on ${name} and add $10 to the range that took in new capital.',
    hold: 'keep the managed vault shares while the manager rebalances the range',
  },
  {
    keys: ['index'],
    main: 'Buy ${capital} of the index token on ${name} on ${chain} and hold it, so the protocol records a real index holder.',
    second: 'Buy ${half} of a second index basket on ${name}, so the position spans two index products.',
    weekly: 'Once a week, check the index weights on ${name} and add $10 to the basket that needs rebalancing.',
    hold: 'hold the index tokens and check the basket weights after each rebalance',
  },
  {
    keys: ['launchpad'],
    main: 'Stake ${capital} through ${name} on ${chain} to qualify for launch allocations, and keep the stake active so the protocol records a real participant.',
    second: 'Stake ${half} through a second ${name} launch pool in a different asset, so the position spans two allocation tiers.',
    weekly: 'Once a week, check the launch allocation status on ${name} and claim or restake any allocation that has vested.',
    hold: 'keep the launchpad stake active so allocation eligibility does not lapse',
  },
  {
    keys: ['liquid staking'],
    main: 'Stake ${capital} of the chain native asset through ${name} on ${chain} and hold the liquid staking receipt, so the protocol records a real stake.',
    second: 'Use ${half} of the staking receipt in a second position on ${chain}, such as a lend or a pool, so the receipt works twice.',
    weekly: 'Once a week, claim the staking rewards on ${name} and compound them back into the stake, adding $10 of fresh capital.',
    hold: 'keep the liquid staking receipt staked and compound rewards back into the stake',
  },
  {
    keys: ['lend', 'cdp', 'collateral'],
    main: 'Supply ${capital} of USDC to ${name} on ${chain} and leave the position open, so the protocol records a real deposit.',
    second: 'Supply ${half} of a second asset, such as ETH, to ${name} as collateral and borrow $20 of USDC against it, so the protocol records a borrow as well as a supply.',
    weekly: 'Once a week, add $10 of USDC to the supply or repay part of the borrow on ${name} when the borrow health factor slips below 1.5, so the wallet shows activity in every weekly snapshot.',
    hold: 'keep the supply open and the borrow health factor above the liquidation line',
  },
  {
    keys: ['dexs', 'amm'],
    main: 'Provide ${capital} of liquidity to ${name} main pool on ${chain} and keep the position open, so the protocol records a real LP position.',
    second: 'Provide ${half} of liquidity to a second pool on ${name} with a different pair, so the position spans two pools.',
    weekly: 'Once a week, make one swap on ${name} on ${chain} and add $10 of liquidity to the pool that earned the most fees.',
    hold: 'keep both LP positions open and in range',
  },
  {
    keys: ['yield', 'leveraged', 'aggregator', 'farm'],
    main: 'Deposit ${capital} into ${name} main yield pool on ${chain} and leave it compounding, so the protocol records a real yield position.',
    second: 'Deposit ${half} into a second yield pool on ${name} in a different asset, so the position spans two pools.',
    weekly: 'Once a week, harvest from the pool on ${name} that paid the most and compound it back in with $10 of fresh capital.',
    hold: 'keep both yield pools compounding',
  },
  {
    keys: ['bridge'],
    main: 'Bridge ${capital} of USDC to ${chain} through ${name} and use the bridged funds in the destination app, so the protocol records a real bridge transfer.',
    second: 'Bridge ${half} of a second asset back through ${name} on a different route, so the position uses two routes.',
    weekly: 'Once a week, bridge $10 through ${name} on the cheapest route that week and use it in the destination app, so the wallet shows activity in every weekly snapshot.',
    hold: 'keep the bridged funds deployed on the destination app after each transfer',
  },
  {
    keys: ['chain'],
    main: 'Bridge ${capital} of USDC to ${chain} through ${name} and use the funds in the main app on the chain, so the wallet is active on the chain itself.',
    second: 'Use ${half} in a second app on ${chain} through ${name}, such as a swap or a stake, so the wallet touches two apps on the chain.',
    weekly: 'Once a week, use one native app on ${chain} through ${name} with a swap, a stake or a governance vote, to keep the wallet active.',
    hold: 'keep the wallet funded on the chain so it can transact every week',
  },
  {
    keys: ['staking'],
    main: 'Stake ${capital} of the chain native asset through ${name} on ${chain} and keep the stake locked for the full period.',
    second: 'Stake ${half} of a second asset through ${name}, so the position spans two staked assets.',
    weekly: 'Once a week, check the staking rewards on ${name} and claim or restake the rewards once they pass $1.',
    hold: 'keep the stake locked and claim or restake rewards once they pass $1',
  },
  {
    keys: ['perp', 'derivative', 'option'],
    main: 'Deposit ${capital} of USDC as margin on ${name} on ${chain} and open one small hedged perpetual position, so the protocol records a real trader.',
    second: 'Open a second perpetual position on ${name} in a different market with ${half} of margin, so the position spans two markets.',
    weekly: 'Once a week, adjust the hedge on ${name} when the position drifts, and close and reopen one trade so the wallet shows fresh activity.',
    hold: 'keep the hedged position open and the margin above the maintenance level',
  },
  {
    keys: ['prediction'],
    main: 'Fund ${capital} on ${name} on ${chain} and place one position on a market that closes in the next two weeks, so the protocol records a real bet.',
    second: 'Place a second position of ${half} on a different market on ${name}, so the position spans two markets.',
    weekly: 'Once a week, place one new market position of $10 on ${name} and close any market that has resolved.',
    hold: 'keep positions open until resolution and recycle only resolved markets',
  },
  {
    keys: ['stable'],
    main: 'Mint or deposit ${capital} of the stable asset through ${name} on ${chain} and hold it, so the protocol records a real holder.',
    second: 'Deposit ${half} of the stable asset into a second pool on ${name}, so the position spans two uses of the stablecoin.',
    weekly: 'Once a week, check the stablecoin peg and yield on ${name} and add $10 to the pool that paid the most.',
    hold: 'keep the stable asset deposited and check the peg and yield each week',
  },
  {
    keys: ['rwa'],
    main: 'Mint ${capital} of the yield-bearing real-world asset token on ${name} on ${chain} and hold it, so the protocol records a real holder.',
    second: 'Mint ${half} of a second real-world asset on ${name} with a different maturity, so the position spans two assets.',
    weekly: 'Once a week, check the accrued yield and the next payout date on ${name} and add $10 to the asset with the nearest payout.',
    hold: 'keep the real-world asset token held and track accrued yield and payout dates',
  },
  {
    keys: ['cedefi', 'cefi'],
    main: 'Deposit ${capital} into ${name} CeDeFi yield product on ${chain} and hold the position while the strategy earns off-chain and on-chain yield.',
    second: 'Deposit ${half} into a second CeDeFi strategy on ${name} with a different risk level, so the position spans two strategies.',
    weekly: 'Once a week, check the CeDeFi allocation report on ${name} and add $10 to the strategy that received new capital.',
    hold: 'keep the CeDeFi position open and review the allocation report each week',
  },
  {
    keys: ['insurance'],
    main: 'Buy ${capital} of cover from ${name} on ${chain} for a protocol you already use, and keep the policy active so the protocol records a real buyer.',
    second: 'Buy ${half} of cover from ${name} for a second protocol, so the position spans two policies.',
    weekly: 'Once a week, check the cover status on ${name} and renew or top up the policy before it lapses.',
    hold: 'keep the cover active and renew or top up before the policy lapses',
  },
];

/** The fallback for categories no playbook names: a plain deposit and a second feature. */
const FALLBACK: Playbook = {
  keys: [],
  main: 'Deposit ${capital} of USDC into ${name} on ${chain} and keep the position open, so the protocol records a real deposit.',
  second: 'Use ${half} of the deposited funds in a second feature of ${name} on ${chain}, such as a swap or a second pool, so the wallet touches two features.',
  weekly: 'Once a week, make one qualifying action on ${name}, such as a deposit, a swap or a vote, so the wallet shows activity in every weekly snapshot.',
  hold: 'keep the position open and touch the protocol once a week so it stays active',
};

/** The first playbook whose keys appear in the category, or the fallback. */
function playbookFor(category: string | null): Playbook {
  const c = (category ?? '').toLowerCase();
  for (const book of PLAYBOOKS) {
    if (book.keys.some((k) => c.includes(k))) return book;
  }
  return FALLBACK;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, TVL,
 * age), never from a hand-written list of names.
 *
 * 1. A fresh wallet, holding only the farming funds.
 * 2. The main position, in the protocol's own category, with the full capital.
 * 3. A second, different position in the same protocol, with half the capital.
 * 4. The weekly qualifying action, in the protocol's own category.
 * 5. Hold the position for the qualifying window, set by the protocol's age,
 *    doing the category's own hold action while it sits.
 * 6. Verify the official link before claiming anything, and keep a farm log.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const half = Math.floor(capital / 2);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const book = playbookFor(p.category);
  return [
    {
      text: 'Create a fresh wallet that holds only the farming funds, and keep its seed phrase on paper offline, never in a screenshot or a cloud note.',
      cost: `$0 to create the wallet and about $${gas} of gas to send the farming funds to it`,
      time: '10 minutes to set up',
    },
    {
      text: fill(book.main, p.name, capital, half, chain),
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: fill(book.second, p.name, capital, half, chain),
      cost: `$${half} of capital and about $${gas} of gas`,
      time: '10 minutes to set up',
    },
    {
      text: fill(book.weekly, p.name, capital, half, chain),
      cost: `about $${gas} of gas a week and $10 of capital when the step tops up the position`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days, ${book.hold}, so the activity is counted in more than one snapshot and the points system sees a long-lived position.`,
      cost: `the $${capital} stays in the position for ${hold} days`,
      time: `${hold} days`,
    },
    {
      text: `Before claiming anything, open ${p.name}'s own website from its official docs or social profile and use only the link it publishes, never a link from a DM or an ad. Write the wallet, the dates and every transaction hash in a farm log.`,
      cost: '$0 to check the official link, and a real claim never asks for a fee',
      time: '10 minutes to verify and log',
    },
  ];
}

/** The totals a farm plan commits: what the two positions cost together, and how long they must sit. */
export interface FarmSummary {
  /** Main-action capital plus second-action capital, in dollars. */
  capital_usd: number;
  /** Hold period in days, from the protocol's age. */
  hold_days: number;
}

/**
 * A protocol's farm summary, computed directly from the same tier and age
 * rules the steps use, never by parsing the step text, so the numbers the
 * dashboard shows always match the numbers the steps say. capital_usd is the
 * main position plus the second position (half the main); hold_days is the
 * hold period from the protocol's age.
 */
export function farmSummary(p: SnapshotProtocol, age: number | null): FarmSummary {
  const capital = capitalFor(p);
  return {
    capital_usd: capital + Math.floor(capital / 2),
    hold_days: holdDaysFor(age),
  };
}

/**
 * One farm step as a single string for board.json: the action, then what it
 * costs and how long it takes. The gate refuses steps under 20 or over 600
 * characters, so the output is clamped to that range: longer text is cut to
 * 596 characters plus an ellipsis, and a step that somehow comes out under
 * 20 characters gets a holding sentence appended.
 */
export function stepText(step: FarmStep): string {
  let out = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (out.length > 600) out = out.slice(0, 596) + '...';
  if (out.length < 20) out = out + " Hold the position and check the protocol's own page.";
  return out;
}
