import { CELL, GRID } from './constants'
import { getBuildingDef, footprintOf } from './catalog'
import { cellToWorld } from './sim'
import type { PlacedBuilding } from './types'

/* Road-network navigation for citizens: A* over road tiles with building
   entrances as off-road endpoints. Pure functions — unit-testable. */

export interface Pt { x: number; z: number }

export interface Graph {
  roadCells: Set<string>
  roadList: [number, number][]
  entrances: Map<string, Pt>
}

export function buildGraph(buildings: PlacedBuilding[]): Graph {
  const roadCells = new Set<string>()
  const roadList: [number, number][] = []
  const occupied = new Set<string>()
  for (const b of buildings) {
    if (b.typeId === 'road') {
      roadCells.add(`${b.x},${b.z}`)
      roadList.push([b.x, b.z])
      continue
    }
    const def = getBuildingDef(b.typeId)
    if (!def) continue
    const [w, d] = footprintOf(def, b.rotation)
    for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < d; dz++) occupied.add(`${b.x + dx},${b.z + dz}`)
  }

  const entrances = new Map<string, Pt>()
  const nearestRoadDist = (cx: number, cz: number) => {
    let best = 99
    for (const [rx, rz] of roadList) {
      const dist = Math.abs(rx - cx) + Math.abs(rz - cz)
      if (dist < best) best = dist
      if (best <= 1) break
    }
    return best
  }
  for (const b of buildings) {
    if (b.typeId === 'road') continue
    const def = getBuildingDef(b.typeId)
    if (!def) continue
    const [w, d] = footprintOf(def, b.rotation)
    let best: { cx: number; cz: number; score: number } | null = null
    for (let dx = -1; dx <= w; dx++) {
      for (let dz = -1; dz <= d; dz++) {
        const edge = dx === -1 || dz === -1 || dx === w || dz === d
        if (!edge) continue
        const cx = b.x + dx
        const cz = b.z + dz
        if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID) continue
        if (occupied.has(`${cx},${cz}`)) continue
        const score = nearestRoadDist(cx, cz) * 10 + (roadCells.has(`${cx},${cz}`) ? 0 : 2)
        if (!best || score < best.score) best = { cx, cz, score }
      }
    }
    if (best) {
      const c = cellToWorld(best.cx, best.cz)
      entrances.set(b.id, { x: c.x, z: c.z })
    }
  }
  return { roadCells, roadList, entrances }
}

function nearestRoadCell(graph: Graph, p: Pt): [number, number] | null {
  let best: [number, number] | null = null
  let bestD = Infinity
  for (const [rx, rz] of graph.roadList) {
    const c = cellToWorld(rx, rz)
    const d = (c.x - p.x) * (c.x - p.x) + (c.z - p.z) * (c.z - p.z)
    if (d < bestD) {
      bestD = d
      best = [rx, rz]
    }
  }
  return best
}

export function findPath(graph: Graph, from: Pt, to: Pt): Pt[] {
  const start = nearestRoadCell(graph, from)
  const goal = nearestRoadCell(graph, to)
  if (!start || !goal) return [to]
  const key = (x: number, z: number) => `${x},${z}`
  if (key(start[0], start[1]) === key(goal[0], goal[1])) return [to]
  const open = new Map<string, number>()
  const came = new Map<string, string>()
  const gScore = new Map<string, number>([[key(start[0], start[1]), 0]])
  const heur = (x: number, z: number) => Math.abs(x - goal[0]) + Math.abs(z - goal[1])
  open.set(key(start[0], start[1]), heur(start[0], start[1]))
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const
  let found: string | null = null
  let guard = 0
  while (open.size && guard++ < 3000) {
    let curKey = ''
    let curF = Infinity
    for (const [k, f] of open) {
      if (f < curF) {
        curF = f
        curKey = k
      }
    }
    open.delete(curKey)
    if (curKey === key(goal[0], goal[1])) {
      found = curKey
      break
    }
    const [cx, cz] = curKey.split(',').map(Number)
    const cg = gScore.get(curKey) ?? Infinity
    for (const [dx, dz] of dirs) {
      const nx = cx + dx
      const nz = cz + dz
      if (!graph.roadCells.has(key(nx, nz))) continue
      const nk = key(nx, nz)
      const ng = cg + 1
      if (ng < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, ng)
        came.set(nk, curKey)
        open.set(nk, ng + heur(nx, nz))
      }
    }
  }
  if (!found) return [to]
  const cells: [number, number][] = []
  let k: string | undefined = found
  while (k) {
    const [x, z] = k.split(',').map(Number)
    cells.push([x, z])
    k = came.get(k)
  }
  cells.reverse()
  const pts: Pt[] = []
  let prevDir = ''
  for (let i = 1; i < cells.length - 1; i++) {
    const dir = `${Math.sign(cells[i][0] - cells[i - 1][0])},${Math.sign(cells[i][1] - cells[i - 1][1])}`
    if (dir !== prevDir && prevDir !== '') pts.push(cellToWorld(cells[i][0], cells[i][1]))
    prevDir = dir
  }
  pts.push(to)
  return pts
}
