/**
 * 角色立绘的轮廓点击蒙版。
 *
 * 立绘是透明背景的 PNG，真正可见的只有角色轮廓。
 * 离线脚本 `scripts/gen_hitmasks.py` 把每张立绘缩成 grid × grid 的位图，
 * 按行优先、小端位序打包成十六进制字符串；渲染层据此判断指针是否落在轮廓上，
 * 轮廓外一律让鼠标穿透到桌面。
 */
export interface HitMask {
  /** 每行 / 每列的格数 */
  grid: number
  /** 位图字节（长度 = ceil(grid * grid / 8)） */
  bits: Uint8Array
}

/** 把十六进制位图解码为字节数组（非法字符按 0 处理） */
export function decodeHitMask(hex: string, grid: number): HitMask {
  const byteCount = Math.ceil((grid * grid) / 8)
  const bits = new Uint8Array(byteCount)
  for (let index = 0; index < byteCount; index += 1) {
    const byte = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16)
    bits[index] = Number.isNaN(byte) ? 0 : byte
  }
  return { grid, bits }
}

/**
 * 判断归一化坐标 (u, v)（图片左上角为 0,0，右下角为 1,1）是否落在蒙版命中格内。
 * 越界坐标一律返回 false。
 */
export function sampleHitMask(mask: HitMask, u: number, v: number): boolean {
  if (!Number.isFinite(u) || !Number.isFinite(v) || u < 0 || u > 1 || v < 0 || v > 1) {
    return false
  }
  const col = Math.min(mask.grid - 1, Math.floor(u * mask.grid))
  const row = Math.min(mask.grid - 1, Math.floor(v * mask.grid))
  const index = row * mask.grid + col
  const byte = mask.bits[index >> 3]
  if (byte === undefined) {
    return false
  }
  return (byte & (1 << (index & 7))) !== 0
}
