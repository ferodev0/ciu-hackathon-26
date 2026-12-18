/**
 * Minimal deterministic Isolation Forest implementation from scratch.
 * Based on Liu, Ting, and Zhou (2008), "Isolation Forest".
 * No external ML libraries are used.
 */

const EULER_MASCHERONI = 0.5772156649

/**
 * Mulberry32 deterministic pseudo-random number generator.
 * @param {number} seed
 * @returns {() => number}
 */
export function createSeededRng(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Average path length of unsuccessful search in a Binary Search Tree of size n.
 * @param {number} n
 * @returns {number}
 */
function averagePathLength(n) {
  if (n <= 1) return 0
  if (n === 2) return 1
  return 2 * (Math.log(n - 1) + EULER_MASCHERONI) - (2 * (n - 1)) / n
}

/**
 * Build a single isolation tree recursively.
 */
function buildTree(samples, depth, heightLimit, rng) {
  const n = samples.length
  if (depth >= heightLimit || n <= 1) {
    return { isLeaf: true, size: n }
  }

  const numFeatures = samples[0].length
  // Pick a random feature that actually varies across samples
  const featureOrder = Array.from({ length: numFeatures }, (_, i) => i)
  for (let i = featureOrder.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[featureOrder[i], featureOrder[j]] = [featureOrder[j], featureOrder[i]]
  }

  let chosenFeature = -1
  let minVal = 0
  let maxVal = 0
  for (const featureIndex of featureOrder) {
    let min = Infinity
    let max = -Infinity
    for (let i = 0; i < n; i += 1) {
      const val = samples[i][featureIndex]
      if (val < min) min = val
      if (val > max) max = val
    }
    if (max - min > 1e-9) {
      chosenFeature = featureIndex
      minVal = min
      maxVal = max
      break
    }
  }

  if (chosenFeature === -1) {
    return { isLeaf: true, size: n }
  }

  const splitValue = minVal + rng() * (maxVal - minVal)
  const left = []
  const right = []
  for (let i = 0; i < n; i += 1) {
    if (samples[i][chosenFeature] < splitValue) {
      left.push(samples[i])
    } else {
      right.push(samples[i])
    }
  }

  if (left.length === 0 || right.length === 0) {
    return { isLeaf: true, size: n }
  }

  return {
    isLeaf: false,
    featureIndex: chosenFeature,
    minVal,
    maxVal,
    splitValue,
    left: buildTree(left, depth + 1, heightLimit, rng),
    right: buildTree(right, depth + 1, heightLimit, rng),
  }
}

/**
 * Compute path length of a single point inside an isolation tree.
 * When scoring unseen points against a normal-only training forest, a value far
 * outside the node's training [minVal, maxVal] range would have been isolated
 * immediately by a split in the gap, so we return depth + 1.
 */
function pathLength(point, node, depth, globalSpans) {
  if (node.isLeaf) {
    return depth + averagePathLength(node.size)
  }
  const f = node.featureIndex
  const value = point[f]
  const pad = Math.max(globalSpans[f] * 0.75, 1e-6)
  if (value < node.minVal - pad || value > node.maxVal + pad) {
    return depth + 1
  }
  if (value < node.splitValue) {
    return pathLength(point, node.left, depth + 1, globalSpans)
  }
  return pathLength(point, node.right, depth + 1, globalSpans)
}

/**
 * Sample without replacement using the seeded PRNG.
 */
function subsample(data, sampleSize, rng) {
  const count = Math.min(sampleSize, data.length)
  const indices = Array.from({ length: data.length }, (_, i) => i)
  const result = []
  for (let i = 0; i < count; i += 1) {
    const pick = i + Math.floor(rng() * (indices.length - i))
    ;[indices[i], indices[pick]] = [indices[pick], indices[i]]
    result.push(data[indices[i]])
  }
  return result
}

export class IsolationForest {
  /**
   * @param {{ numTrees?: number, sampleSize?: number, seed?: number }} options
   */
  constructor({ numTrees = 100, sampleSize = 64, seed = 42 } = {}) {
    this.numTrees = numTrees
    this.sampleSize = sampleSize
    this.seed = seed
    this.trees = []
    this.trainedSampleSize = 0
  }

  /**
   * Fit the forest on numeric feature vectors.
   * @param {number[][]} data
   */
  fit(data) {
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('IsolationForest requires non-empty training data.')
    }
    const rng = createSeededRng(this.seed)
    const effectiveSampleSize = Math.min(this.sampleSize, data.length)
    const heightLimit = Math.ceil(Math.log2(Math.max(effectiveSampleSize, 2)))
    this.trainedSampleSize = effectiveSampleSize
    this.trees = []

    const numFeatures = data[0].length
    this.globalSpans = new Array(numFeatures).fill(0)
    for (let f = 0; f < numFeatures; f += 1) {
      let min = Infinity
      let max = -Infinity
      for (let i = 0; i < data.length; i += 1) {
        if (data[i][f] < min) min = data[i][f]
        if (data[i][f] > max) max = data[i][f]
      }
      this.globalSpans[f] = max - min
    }

    for (let i = 0; i < this.numTrees; i += 1) {
      const sample = subsample(data, effectiveSampleSize, rng)
      this.trees.push(buildTree(sample, 0, heightLimit, rng))
    }
  }

  /**
   * Return normalized anomaly score in [0, 1]. Higher means more anomalous.
   * @param {number[]} point
   * @returns {number}
   */
  score(point) {
    if (this.trees.length === 0) {
      throw new Error('IsolationForest must be fitted before scoring.')
    }
    let totalPath = 0
    for (let i = 0; i < this.trees.length; i += 1) {
      totalPath += pathLength(point, this.trees[i], 0, this.globalSpans)
    }
    const avgPath = totalPath / this.trees.length
    const c = averagePathLength(this.trainedSampleSize)
    if (c === 0) return 0
    return Math.pow(2, -avgPath / c)
  }
}
