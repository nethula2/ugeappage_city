import { createHash, randomBytes } from 'node:crypto'
import { tiles, rent, worth, districts } from '../shared/city.js'

export const DEFAULT_SETTINGS = {
  startingBalance: 20000,
  maxPlayers: 8,
  turnDurationSec: 60,
  taxMultiplier: 1,
  allowLoans: true,
  allowTrading: true,
  maxBuildingLevel: 5,
  startingProperties: 0,
  allowAuctions: true,
  gracefulBankruptcy: false
}

export const cards = [
  ['Night market', 'Collect 140 from stall permits.', 'bonus'],
  ['Broken mast', 'Pay 90 to reopen the harbor.', 'penalty'],
  ['Sea spray', 'Pay 25 per building level for repainting.', 'repair'],
  ['Lantern ferry', 'Advance two spaces and resolve the destination.', 'move'],
  ['Shared gardens', 'Contribute 35 to the next active builder.', 'gift']
].map(([title, description, effect], id) => ({ id, title, description, effect }))

function check(v) {
  if (!v) throw Error('Illegal or stale action')
}

function sha256(s) {
  return createHash('sha256').update(String(s)).digest('hex')
}

function freshStats() {
  return {
    rentEarned: 0,
    rentPaid: 0,
    taxPaid: 0,
    tradesDone: 0,
    buildsDone: 0,
    propertiesBought: 0,
    diceRolls: 0
  }
}

export function fresh(roomId, players, now, advanced = true, mode = 'FFA', customSettings = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...customSettings }
  const turnMs = settings.turnDurationSec * 1000
  const props = tiles
    .filter(t => t.type === 'property')
    .map(t => ({
      tileId: t.id,
      ownerId: null,
      coOwnerId: null,
      buildingLevel: 0,
      mortgaged: false,
      insuredUntilTurn: 0,
      leasedToId: null,
      leaseUntilTurn: 0,
      leaseFee: 0
    }))

  const mappedPlayers = players.map((p, i) => ({
    ...p,
    balance: settings.startingBalance,
    loan: 0,
    loanRoundsLeft: 0,
    emergencyLoan: 0,
    creditScore: 650,
    afkStrikes: 0,
    team: p.team || (i % 2 === 0 ? 'A' : 'B'),
    position: 0,
    out: false,
    properties: [],
    stats: freshStats()
  }))

  // Optional starting property distribution
  if (settings.startingProperties > 0) {
    let idx = 0
    for (let round = 0; round < settings.startingProperties; round++) {
      for (const pl of mappedPlayers) {
        while (idx < props.length && props[idx].ownerId) idx++
        if (idx < props.length) {
          props[idx].ownerId = pl.id
          pl.properties.push(props[idx].tileId)
          idx++
        }
      }
    }
  }

  const nextSeed = randomBytes(16).toString('hex')
  return {
    boardSize: tiles.length,
    roomId,
    advanced,
    mode,
    settings,
    winningTeam: null,
    paused: false,
    pauseVotes: [],
    players: mappedPlayers,
    properties: props,
    deposits: [],
    p2pLoans: [],
    investments: [],
    immunities: [],
    auction: null,
    fairness: {
      commitHash: sha256(nextSeed),
      _nextSeed: nextSeed
    },
    auditHash: sha256(roomId + ':' + now),
    phase: 'waiting',
    turnNumber: 1,
    currentPlayerId: mappedPlayers[0].id,
    log: [],
    revision: 0,
    deadline: now + turnMs,
    diceResult: null,
    trade: null,
    card: null,
    winners: []
  }
}

const owned = (g, p) => g.properties.filter(a => a.ownerId === p.id)
const group = (g, a) => g.properties.filter(b => tiles[b.tileId].district === tiles[a.tileId].district)

function log(g, s) {
  const entry = g.turnNumber + ' · ' + s
  g.log.push(entry)
  if (g.log.length > 120) g.log.shift()
  g.auditHash = sha256((g.auditHash || '') + '|' + entry)
}

function hasImmunity(g, aId, bId) {
  return (g.immunities || []).some(
    im =>
      im.untilTurn >= g.turnNumber &&
      ((im.aId === aId && im.bId === bId) || (im.aId === bId && im.bId === aId))
  )
}

function pay(g, p, n, q, isTax = false) {
  check(Number.isSafeInteger(n) && n >= 0)
  for (const a of owned(g, p)) {
    while (p.balance < n && a.buildingLevel) {
      a.buildingLevel--
      const value = tiles[a.tileId].upgradeCost / 2
      p.balance += value
      log(g, p.name + ' sold a level at ' + tiles[a.tileId].name + ' +' + value)
    }
  }
  for (const a of owned(g, p)) {
    if (p.balance < n && !a.mortgaged && (a.insuredUntilTurn || 0) < g.turnNumber) {
      a.mortgaged = true
      p.balance += tiles[a.tileId].price / 2
      log(g, p.name + ' mortgaged ' + tiles[a.tileId].name + ' +' + tiles[a.tileId].price / 2)
    }
  }
  // Graceful bankruptcy recovery: automatic emergency loan if enabled and unused
  if (
    p.balance < n &&
    g.settings?.gracefulBankruptcy &&
    !(p.emergencyLoan > 0) &&
    g.settings?.allowLoans !== false
  ) {
    p.balance += 300
    p.emergencyLoan = 300
    p.creditScore = Math.max(300, (p.creditScore || 650) - 25)
    log(g, p.name + ' received emergency recovery loan +300')
  }

  const paid = Math.min(n, p.balance)
  p.balance -= paid
  if (q) {
    q.balance += paid
    if (q.stats) q.stats.rentEarned += paid
    if (p.stats) p.stats.rentPaid += paid
  } else if (isTax && p.stats) {
    p.stats.taxPaid += paid
  }
  log(g, p.name + ' −' + paid + (q ? ' → ' + q.name + ' +' + paid : ''))
  if (paid < n) {
    p.out = true
    p.creditScore = Math.max(300, (p.creditScore || 650) - 80)
    log(g, p.name + ' bankrupt')
    for (const a of owned(g, p)) {
      Object.assign(a, {
        ownerId: null,
        coOwnerId: null,
        mortgaged: false,
        buildingLevel: 0,
        leasedToId: null
      })
    }
  }
}

function next(g, now) {
  if (g.trade?.status === 'pending') g.trade.status = 'expired'
  if (g.trade && (g.trade.expiresAtTurn || 9999) <= g.turnNumber) g.trade.status = 'expired'
  g.auction = null

  const live = g.players.filter(p => !p.out)
  if (g.mode === 'TEAMS') {
    const teams = [...new Set(live.map(p => p.team))]
    if (teams.length <= 1) {
      g.phase = 'ended'
      g.winningTeam = teams[0] || null
      g.winners = live.map(p => p.id)
      return
    }
    if (g.turnNumber >= 40 * g.players.length) {
      g.phase = 'ended'
      const scoreA = live.filter(p => p.team === 'A').reduce((s, p) => s + worth(g, p), 0)
      const scoreB = live.filter(p => p.team === 'B').reduce((s, p) => s + worth(g, p), 0)
      if (scoreA === scoreB) {
        g.winningTeam = null
        g.winners = live.map(p => p.id)
      } else {
        g.winningTeam = scoreA > scoreB ? 'A' : 'B'
        g.winners = live.filter(p => p.team === g.winningTeam).map(p => p.id)
      }
      return
    }
  } else {
    const minLive = g.players.length > 1 ? 1 : 0
    if (live.length <= minLive || g.turnNumber >= 40 * g.players.length) {
      g.phase = 'ended'
      const best = live.length ? Math.max(...live.map(p => worth(g, p))) : 0
      g.winners = live.filter(p => worth(g, p) === best).map(p => p.id)
      return
    }
  }

  let i = g.players.findIndex(p => p.id === g.currentPlayerId)
  do {
    i = (i + 1) % g.players.length
  } while (g.players[i].out)
  g.currentPlayerId = g.players[i].id
  g.turnNumber++
  g.phase = 'waiting'
  const turnMs = (g.settings?.turnDurationSec || 60) * 1000
  g.deadline = now + turnMs
  g.card = null
  g.trade = null

  // Enforce 2-round bank loan repayment deadline
  const activePlayer = g.players[i]
  if ((activePlayer.loan || 0) > 0) {
    activePlayer.loanRoundsLeft = (activePlayer.loanRoundsLeft ?? 2) - 1
    if (activePlayer.loanRoundsLeft <= 0) {
      const seized = activePlayer.balance
      activePlayer.balance = 0
      activePlayer.loan = 0
      activePlayer.loanRoundsLeft = 0
      activePlayer.out = true
      activePlayer.creditScore = Math.max(300, (activePlayer.creditScore || 650) - 80)
      for (const a of owned(g, activePlayer)) {
        Object.assign(a, {
          ownerId: null,
          coOwnerId: null,
          mortgaged: false,
          buildingLevel: 0,
          leasedToId: null
        })
      }
      log(
        g,
        activePlayer.name +
          ' defaulted on bank loan — all money (−' +
          seized +
          ') seized by bank & bankrupt'
      )
      return next(g, now)
    }
  }

  // Mature Fixed Deposits
  if (g.deposits?.length) {
    const remaining = []
    for (const dep of g.deposits) {
      if (dep.maturesAtTurn <= g.turnNumber) {
        const owner = g.players.find(pl => pl.id === dep.playerId && !pl.out)
        if (owner) {
          owner.balance += dep.payout
          log(g, owner.name + ' fixed deposit matured +' + dep.payout)
        }
      } else {
        remaining.push(dep)
      }
    }
    g.deposits = remaining
  }

  // Collect active property leases
  for (const prop of g.properties) {
    if (prop.leasedToId && (prop.leaseUntilTurn || 0) >= g.turnNumber && prop.leaseFee > 0) {
      const lessee = g.players.find(pl => pl.id === prop.leasedToId && !pl.out)
      const lessor = g.players.find(pl => pl.id === prop.ownerId && !pl.out)
      if (lessee && lessor && lessee.id === g.currentPlayerId) {
        pay(g, lessee, prop.leaseFee, lessor)
      }
    } else if (prop.leasedToId && (prop.leaseUntilTurn || 0) < g.turnNumber) {
      prop.leasedToId = null
      prop.leaseFee = 0
    }
  }

  // Prune expired rent immunities
  if (g.immunities?.length) {
    g.immunities = g.immunities.filter(im => im.untilTurn >= g.turnNumber)
  }
}

function move(g, p, n) {
  if (p.position + n >= tiles.length) {
    p.balance += 2000
    log(g, p.name + ' crossed ' + tiles[0].name + ' +2000')
  }
  p.position = (p.position + n) % tiles.length
}

function resolve(g, p, rng, now) {
  const t = tiles[p.position]
  const a = g.properties.find(x => x.tileId === p.position)
  g.phase = 'building'
  log(g, p.name + ' reached ' + t.name)

  // Pay district bond investment dividends
  for (const inv of g.investments || []) {
    if (inv.district === t.district) {
      const investor = g.players.find(pl => pl.id === inv.playerId && !pl.out)
      if (investor) {
        investor.balance += 15
        log(g, investor.name + ' bond dividend (' + t.district + ') +15')
      }
    }
  }

  if (a) {
    if (!a.ownerId && p.balance >= t.price) {
      g.phase = 'buying'
    } else if (!a.ownerId && g.settings?.allowAuctions && g.players.filter(x => !x.out).length > 1) {
      g.phase = 'auction'
      g.auction = {
        tileId: a.tileId,
        highestBid: 90,
        highestBidderId: null,
        passedIds: [],
        endsAt: now + 15000
      }
      log(g, 'Auction opened for ' + t.name)
    } else if (a.ownerId && a.ownerId !== p.id && a.coOwnerId !== p.id && a.leasedToId !== p.id) {
      const owner = g.players.find(x => x.id === a.ownerId)
      const coOwner = a.coOwnerId ? g.players.find(x => x.id === a.coOwnerId && !x.out) : null
      if (g.mode === 'TEAMS' && owner && owner.team === p.team) {
        log(g, p.name + ' visited teammate ' + owner.name + ' (no rent)')
      } else if (owner && hasImmunity(g, p.id, owner.id)) {
        log(g, p.name + ' has rent immunity with ' + owner.name)
      } else {
        const due = rent(a)
        if (coOwner && owner && due > 0) {
          const half = Math.floor(due / 2)
          pay(g, p, half, owner)
          if (!p.out) pay(g, p, due - half, coOwner)
        } else {
          pay(g, p, due, owner)
        }
      }
    }
  } else if (t.id === 30) {
    p.position = 10
    log(g, p.name + ' transferred to Customs Hall (release fee Rs. 500)')
    pay(g, p, 500, null)
  } else if (t.type === 'tax') {
    const taxAmt = Math.round(t.price * (g.settings?.taxMultiplier ?? 1))
    if (taxAmt > 0) pay(g, p, taxAmt, null, true)
  } else if (t.type === 'event' && g.advanced) {
    const card = (g.card = cards[[2, 17, 33].includes(t.id) ? [0, 2, 4][rng(3)] : [1, 3][rng(2)]])
    log(g, card.title + ' · ' + card.description)
    switch (card.effect) {
      case 'move':
        move(g, p, 2)
        return resolve(g, p, rng, now)
      case 'repair': {
        const insuredCount = owned(g, p).filter(x => (x.insuredUntilTurn || 0) >= g.turnNumber).length
        const raw = owned(g, p).reduce((s, prop) => s + 25 * prop.buildingLevel, 0)
        pay(g, p, insuredCount > 0 ? Math.floor(raw / 2) : raw)
        break
      }
      case 'gift': {
        const i = g.players.indexOf(p)
        const q = g.players.slice(i + 1).concat(g.players.slice(0, i)).find(x => !x.out)
        pay(g, p, 35, q)
        break
      }
      case 'bonus':
        p.balance += 140
        log(g, p.name + ' +140')
        break
      default:
        pay(g, p, 90)
    }
  }
  if (p.out) next(g, now)
}

export function step(state, id, m, now, rng) {
  const g = structuredClone(state)
  if (g.paused && m.kind !== 'vote_pause' && id !== null) {
    throw Error('Game is paused.')
  }
  const p = g.players.find(x => x.id === g.currentPlayerId)
  const a = g.properties.find(x => x.tileId === m.tile)
  const t = tiles[m.tile]
  const act = m.kind
  const phase = g.phase
  check(phase !== 'ended')

  if (id === null) {
    if (g.paused) return g
    if (g.at) {
      check(now >= g.at)
      if (phase === 'rolling') {
        g.phase = 'moving'
        g.at = now + g.diceResult.reduce((x, y) => x + y) * 280
      } else if (phase === 'moving') {
        move(g, p, g.diceResult[0] + g.diceResult[1])
        g.phase = 'resolving-tile'
        g.at = now + 350
      } else {
        delete g.at
        resolve(g, p, rng, now)
      }
    } else if (phase === 'auction' && g.auction) {
      check(now >= g.auction.endsAt)
      if (g.auction.highestBidderId) {
        const winner = g.players.find(x => x.id === g.auction.highestBidderId && !x.out)
        const prop = g.properties.find(x => x.tileId === g.auction.tileId)
        if (winner && prop && winner.balance >= g.auction.highestBid) {
          winner.balance -= g.auction.highestBid
          prop.ownerId = winner.id
          if (winner.stats) winner.stats.propertiesBought++
          log(g, winner.name + ' won auction for ' + tiles[prop.tileId].name + ' −' + g.auction.highestBid)
        }
      } else {
        log(g, 'Auction ended with no bids')
      }
      g.auction = null
      g.phase = 'building'
    } else {
      check(now >= g.deadline || act === 'remove')
      if (act === 'remove') {
        const q = g.players.find(x => x.id === m.target && !x.out)
        check(q)
        q.out = true
        q.balance = 0
        log(g, q.name + ' removed for inactivity')
        for (const b of owned(g, q)) {
          Object.assign(b, { ownerId: null, coOwnerId: null, buildingLevel: 0, mortgaged: false })
        }
        if (phase === 'trading') {
          g.trade.status = 'expired'
          g.phase = 'building'
        }
        if (q === p || g.players.filter(x => !x.out).length <= 1) next(g, now)
      } else {
        p.afkStrikes = (p.afkStrikes || 0) + 1
        log(g, 'Turn timed out (' + p.name + ' AFK #' + p.afkStrikes + ')')
        next(g, now)
      }
    }
  } else {
    check(now < g.deadline || phase === 'auction' || act === 'vote_pause')
    check(m.revision === g.revision)
    const actor = g.players.find(x => x.id === id && !x.out)
    if (act === 'vote_pause') {
      check(actor)
      g.pauseVotes = g.pauseVotes || []
      if (g.pauseVotes.includes(id)) g.pauseVotes = g.pauseVotes.filter(x => x !== id)
      else g.pauseVotes.push(id)
      const liveCount = g.players.filter(x => !x.out).length
      if (g.pauseVotes.length > liveCount / 2) {
        g.paused = !g.paused
        g.pauseVotes = []
        log(g, g.paused ? 'Match paused by vote' : 'Match resumed by vote')
      }
      g.revision++
      return g
    }

    if (phase === 'auction' && g.auction && (act === 'bid' || act === 'pass_bid')) {
      check(actor)
      if (act === 'bid') {
        const amt = Number(m.amount)
        const minBid = g.auction.highestBidderId ? g.auction.highestBid + 1 : g.auction.highestBid
        check(Number.isSafeInteger(amt) && amt >= minBid && actor.balance >= amt)
        g.auction.highestBid = amt
        g.auction.highestBidderId = actor.id
        g.auction.endsAt = now + 10000
        log(g, actor.name + ' bid ' + amt + ' on ' + tiles[g.auction.tileId].name)
      } else {
        if (!g.auction.passedIds.includes(actor.id)) g.auction.passedIds.push(actor.id)
        const liveIds = g.players.filter(x => !x.out && x.id !== g.auction.highestBidderId).map(x => x.id)
        if (liveIds.every(lid => g.auction.passedIds.includes(lid))) {
          if (g.auction.highestBidderId) {
            const winner = g.players.find(x => x.id === g.auction.highestBidderId)
            const prop = g.properties.find(x => x.tileId === g.auction.tileId)
            winner.balance -= g.auction.highestBid
            prop.ownerId = winner.id
            if (winner.stats) winner.stats.propertiesBought++
            log(g, winner.name + ' won auction for ' + tiles[prop.tileId].name + ' −' + g.auction.highestBid)
          }
          g.auction = null
          g.phase = 'building'
        }
      }
      for (const x of g.players) x.properties = owned(g, x).map(b => b.tileId)
      g.revision++
      return g
    }

    const isP2PReply =
      (act === 'accept_p2p_loan' || act === 'reject_p2p_loan') &&
      (g.p2pLoans || []).some(l => l.id === m.target && l.borrowerId === id && l.status === 'pending')
    const isTradeReply = phase === 'trading' && g.trade?.toPlayerId === id
    check(actor && (isP2PReply || (phase === 'trading' ? g.trade?.toPlayerId === id : p === actor)))

    if (act === 'roll') {
      check(phase === 'waiting')
      g.phase = 'rolling'
      g.at = now + 1600
      g.diceResult = [rng(6) + 1, rng(6) + 1]
      g.origin = p.position
      g.rollId = g.turnNumber
      if (p.stats) p.stats.diceRolls++
      const revealSeed = g.fairness?._nextSeed || 'seed'
      const nextSeed = randomBytes(16).toString('hex')
      g.fairness = {
        commitHash: sha256(nextSeed),
        lastReveal: {
          seed: revealSeed,
          hash: sha256(revealSeed),
          roll: [...g.diceResult]
        },
        _nextSeed: nextSeed
      }
      log(g, p.name + ' rolled ' + g.diceResult.join(' + '))
    } else if (act === 'end') {
      check(['buying', 'building'].includes(phase))
      next(g, now)
    } else if (act === 'start_auction') {
      check(phase === 'buying' && g.settings?.allowAuctions && g.players.filter(x => !x.out).length > 1)
      g.phase = 'auction'
      g.auction = {
        tileId: p.position,
        highestBid: 90,
        highestBidderId: null,
        passedIds: [],
        endsAt: now + 15000
      }
      log(g, p.name + ' opened auction for ' + tiles[p.position].name)
    } else if (act === 'buy') {
      check(phase === 'buying' && a && !a.ownerId && p.position === a.tileId && p.balance >= t.price)
      a.ownerId = id
      p.balance -= t.price
      if (p.stats) p.stats.propertiesBought++
      g.phase = 'building'
      log(g, p.name + ' bought ' + t.name + ' −' + t.price)
    } else if (act === 'join_property') {
      check(phase === 'buying' && a && !a.ownerId && p.position === a.tileId)
      const partner = g.players.find(x => x.id === m.partnerId && !x.out && x.id !== id)
      check(partner)
      const half = Math.ceil(t.price / 2)
      check(p.balance >= half && partner.balance >= t.price - half)
      p.balance -= half
      partner.balance -= t.price - half
      a.ownerId = id
      a.coOwnerId = partner.id
      if (p.stats) p.stats.propertiesBought++
      g.phase = 'building'
      log(g, p.name + ' & ' + partner.name + ' co-bought ' + t.name + ' −' + t.price)
    } else if (act === 'take_loan') {
      check(g.settings?.allowLoans !== false && ['waiting', 'buying', 'building'].includes(phase))
      const amt = Number(m.amount)
      const currentLoan = p.loan || 0
      const maxLoan = (p.creditScore || 650) >= 700 ? 1500 : 1000
      check(Number.isSafeInteger(amt) && amt >= 50 && currentLoan + amt <= maxLoan)
      p.balance += amt
      p.loan = currentLoan + amt
      if (currentLoan === 0) p.loanRoundsLeft = 2
      log(g, p.name + ' took bank loan +' + amt + ' (due in ' + (p.loanRoundsLeft ?? 2) + ' rounds)')
    } else if (act === 'repay_loan') {
      check(['waiting', 'buying', 'building'].includes(phase))
      const currentLoan = p.loan || 0
      check(currentLoan > 0)
      const amt = m.amount === undefined ? currentLoan : Number(m.amount)
      check(Number.isSafeInteger(amt) && amt > 0 && amt <= currentLoan)
      const cost = amt + Math.ceil((amt * 10) / 100)
      check(p.balance >= cost)
      p.balance -= cost
      p.loan = currentLoan - amt
      if (p.loan === 0) p.loanRoundsLeft = 0
      p.creditScore = Math.min(850, (p.creditScore || 650) + 15)
      log(g, p.name + ' repaid bank loan −' + cost)
    } else if (act === 'emergency_loan') {
      check(g.settings?.allowLoans !== false && ['waiting', 'buying', 'building'].includes(phase))
      check(!(p.emergencyLoan > 0) && p.balance < 300)
      p.balance += 300
      p.emergencyLoan = 300
      p.creditScore = Math.max(300, (p.creditScore || 650) - 20)
      log(g, p.name + ' took emergency loan +300')
    } else if (act === 'repay_emergency') {
      check(['waiting', 'buying', 'building'].includes(phase) && (p.emergencyLoan || 0) > 0)
      const cost = 360
      check(p.balance >= cost)
      p.balance -= cost
      p.emergencyLoan = 0
      p.creditScore = Math.min(850, (p.creditScore || 650) + 10)
      log(g, p.name + ' repaid emergency loan −360')
    } else if (act === 'open_deposit') {
      check(['waiting', 'buying', 'building'].includes(phase))
      const amt = Number(m.amount)
      check((amt === 200 || amt === 500) && p.balance >= amt)
      p.balance -= amt
      g.deposits = g.deposits || []
      g.deposits.push({
        id: String(g.revision),
        playerId: id,
        principal: amt,
        maturesAtTurn: g.turnNumber + 5,
        payout: Math.round(amt * 1.15)
      })
      log(g, p.name + ' opened fixed deposit −' + amt)
    } else if (act === 'invest_city') {
      check(['waiting', 'buying', 'building'].includes(phase))
      const district = String(m.district || '')
      check(districts.includes(district) && p.balance >= 200)
      p.balance -= 200
      g.investments = g.investments || []
      g.investments.push({ playerId: id, district, amount: 200 })
      log(g, p.name + ' invested in ' + district + ' bond −200')
    } else if (act === 'insure_property') {
      check(['waiting', 'buying', 'building'].includes(phase) && a && a.ownerId === id && p.balance >= 25)
      p.balance -= 25
      a.insuredUntilTurn = g.turnNumber + 8
      log(g, p.name + ' insured ' + t.name + ' −25')
    } else if (act === 'offer_immunity') {
      check(g.settings?.allowTrading !== false && ['building', 'waiting'].includes(phase))
      const q = g.players.find(x => x.id === m.target && !x.out && x.id !== id)
      const turns = Number(m.turns || 5)
      const fee = Number(m.amount || 0)
      check(q && Number.isSafeInteger(turns) && turns >= 1 && turns <= 10 && fee >= 0 && p.balance >= fee)
      p.balance -= fee
      q.balance += fee
      g.immunities = g.immunities || []
      g.immunities.push({ aId: id, bId: q.id, untilTurn: g.turnNumber + turns })
      log(g, p.name + ' & ' + q.name + ' signed ' + turns + '-turn rent immunity')
    } else if (act === 'lease_property') {
      check(g.settings?.allowTrading !== false && ['building', 'waiting'].includes(phase) && a && a.ownerId === id)
      const q = g.players.find(x => x.id === m.target && !x.out && x.id !== id)
      const turns = Number(m.turns || 4)
      const fee = Number(m.amount || 20)
      check(q && !a.mortgaged && Number.isSafeInteger(turns) && turns >= 1 && turns <= 8 && fee > 0)
      a.leasedToId = q.id
      a.leaseUntilTurn = g.turnNumber + turns
      a.leaseFee = fee
      log(g, p.name + ' leased ' + t.name + ' to ' + q.name + ' (' + fee + '/turn)')
    } else if (act === 'offer_p2p_loan') {
      check(g.settings?.allowLoans !== false && ['waiting', 'buying', 'building'].includes(phase))
      const borrower = g.players.find(x => x.id === m.target && !x.out && x.id !== id)
      const amt = Number(m.amount)
      const interest = Number(m.interest ?? 10)
      check(borrower && Number.isSafeInteger(amt) && amt >= 50 && amt <= p.balance && interest >= 0 && interest <= 50)
      g.p2pLoans = g.p2pLoans || []
      g.p2pLoans.push({
        id: String(g.revision),
        lenderId: id,
        borrowerId: borrower.id,
        principal: amt,
        repayAmount: amt + Math.ceil((amt * interest) / 100),
        status: 'pending'
      })
      log(g, p.name + ' offered ' + amt + ' P2P loan to ' + borrower.name)
    } else if (act === 'accept_p2p_loan' || act === 'reject_p2p_loan') {
      const loan = (g.p2pLoans || []).find(l => l.id === m.target && l.borrowerId === id && l.status === 'pending')
      check(loan)
      const lender = g.players.find(x => x.id === loan.lenderId && !x.out)
      if (act === 'accept_p2p_loan' && lender && lender.balance >= loan.principal) {
        lender.balance -= loan.principal
        actor.balance += loan.principal
        loan.status = 'active'
        log(g, actor.name + ' accepted P2P loan +' + loan.principal + ' from ' + lender.name)
      } else {
        loan.status = 'rejected'
        log(g, actor.name + ' rejected P2P loan')
      }
    } else if (act === 'repay_p2p_loan') {
      const loan = (g.p2pLoans || []).find(l => l.id === m.target && l.borrowerId === id && l.status === 'active')
      check(loan && actor.balance >= loan.repayAmount)
      const lender = g.players.find(x => x.id === loan.lenderId && !x.out)
      actor.balance -= loan.repayAmount
      if (lender) lender.balance += loan.repayAmount
      loan.status = 'repaid'
      log(g, actor.name + ' repaid P2P loan −' + loan.repayAmount)
    } else if (['mortgage', 'redeem', 'build'].includes(act)) {
      check(['waiting', 'building', 'buying'].includes(phase) && a && a.ownerId === id)
      let cost = t.upgradeCost
      if (act === 'build') {
        check(g.advanced && group(g, a).every(b => b.ownerId === id && !b.mortgaged))
        a.buildingLevel++
        if (p.stats) p.stats.buildsDone++
      } else if (act === 'mortgage') {
        check(!a.mortgaged && group(g, a).every(b => !b.buildingLevel))
        cost = -t.price / 2
        a.mortgaged = true
      } else {
        check(a.mortgaged)
        cost = Math.ceil(t.price * 0.55)
        a.mortgaged = false
      }
      check(p.balance >= cost)
      p.balance -= cost
      log(g, p.name + ' ' + act + ' ' + t.name + ' ' + (cost <= 0 ? '+' : '−') + Math.abs(cost))
    } else {
      check(g.advanced && g.settings?.allowTrading !== false)
      const old = g.trade
      if (act === 'offer') {
        check(phase === 'building' || (phase === 'trading' && old.fromPlayerId === m.target))
        const q = g.players.find(x => x.id === m.target && !x.out && x.id !== id)
        check(q)
        for (const [cash, ids, who] of [
          [m.give, m.send, actor],
          [m.take, m.receive, q]
        ]) {
          check(
            Number.isSafeInteger(cash) &&
              cash >= 0 &&
              cash <= who.balance &&
              Array.isArray(ids) &&
              ids.length <= 16 &&
              new Set(ids).size === ids.length
          )
          for (const key of ids) {
            const b = owned(g, who).find(x => x.tileId === key)
            check(b && !b.mortgaged && group(g, b).every(x => !x.buildingLevel))
          }
        }
        check(m.give || m.take || m.send.length || m.receive.length)
        g.trade = {
          id: String(g.revision),
          fromPlayerId: id,
          toPlayerId: q.id,
          offeredCash: m.give,
          requestedCash: m.take,
          offeredProperties: m.send,
          requestedProperties: m.receive,
          expiresAtTurn: g.turnNumber + 2,
          status: 'pending'
        }
        g.phase = 'trading'
        log(g, actor.name + ' proposed a trade to ' + q.name)
      } else {
        check(phase === 'trading' && ['accept', 'reject'].includes(act) && old.status === 'pending')
        if (act === 'accept') {
          const from = g.players.find(x => x.id === old.fromPlayerId)
          const n = old.offeredCash - old.requestedCash
          from.balance -= n
          actor.balance += n
          for (const b of g.properties) {
            if (old.offeredProperties.includes(b.tileId)) b.ownerId = id
            if (old.requestedProperties.includes(b.tileId)) b.ownerId = from.id
          }
          if (actor.stats) actor.stats.tradesDone++
          if (from.stats) from.stats.tradesDone++
          log(
            g,
            from.name +
              ' sent ' +
              old.offeredCash +
              ' and ' +
              old.offeredProperties.map(i => tiles[i].name).join(',') +
              ' to ' +
              actor.name +
              ' for ' +
              old.requestedCash +
              ' and ' +
              old.requestedProperties.map(i => tiles[i].name).join(',')
          )
        }
        old.status = act === 'accept' ? 'accepted' : 'rejected'
        g.phase = 'building'
        log(g, actor.name + ' ' + old.status)
      }
    }
  }
  for (const x of g.players) x.properties = owned(g, x).map(b => b.tileId)
  g.revision++
  return g
}
