import type { FloatingImage } from '../types/remonote';

export interface ImageWrapSpacer {
  key: string;
  float: 'left' | 'right';
  clear: 'left' | 'right' | 'both';
  width: string;
  height: number;
  insetTop: number;
}

export interface EditorFlowBox {
  left: number;
  top: number;
  width: number;
}

export interface TitleBox {
  left: number;
  top: number;
  bottom: number;
  width: number;
}

export interface ImageWrapLayoutResult {
  spacers: ImageWrapSpacer[];
  titlePaddingLeft: number;
  titlePaddingRight: number;
}

interface RawWrapItem {
  id: string;
  relTop: number;
  relBottom: number;
  mode: 'left' | 'right' | 'full';
  spacerWidth: number;
}

const PAD_X = 14;
const PAD_Y = 10;
const CAPTION_EXTRA_H = 26;
const MIN_READABLE_COL = 125;

function getImageBoundingBox(img: FloatingImage) {
  const rad = ((img.rotation || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const cx = img.x + img.width / 2;
  const cy = img.y + img.height / 2;
  const bbW = img.width * cos + img.height * sin;
  const bbH = img.width * sin + img.height * cos;
  return {
    left: cx - bbW / 2,
    right: cx + bbW / 2,
    top: cy - bbH / 2,
    bottom: cy + bbH / 2 + (img.caption ? CAPTION_EXTRA_H : 0),
  };
}

function overlapsVertically(a: RawWrapItem, b: RawWrapItem): boolean {
  return a.relTop < b.relBottom && b.relTop < a.relBottom;
}

export function computeImageWrapLayout(
  images: FloatingImage[],
  editorBox: EditorFlowBox,
  titleBox?: TitleBox | null
): ImageWrapLayoutResult {
  let titlePaddingLeft = 0;
  let titlePaddingRight = 0;

  if (editorBox.width <= 40) {
    return { spacers: [], titlePaddingLeft: 0, titlePaddingRight: 0 };
  }

  let items: RawWrapItem[] = [];

  for (const img of images) {
    const wrapMode = img.wrapMode ?? 'auto';
    if (wrapMode === 'none') continue;

    const bb = getImageBoundingBox(img);

    // Protect discreet title line if user drags a photo up near the top-left title
    if (titleBox && titleBox.width > 40) {
      if (bb.bottom + PAD_Y > titleBox.top && bb.top - PAD_Y < titleBox.bottom) {
        const tRelLeft = Math.max(0, bb.left - titleBox.left - PAD_X);
        const tRelRight = Math.min(titleBox.width, bb.right - titleBox.left + PAD_X);
        if (tRelRight > 0 && tRelLeft < titleBox.width) {
          const leftRoom = tRelLeft;
          const rightRoom = titleBox.width - tRelRight;
          if (leftRoom >= rightRoom) {
            titlePaddingRight = Math.max(titlePaddingRight, Math.round(titleBox.width - tRelLeft));
          } else {
            titlePaddingLeft = Math.max(titlePaddingLeft, Math.round(tRelRight));
          }
        }
      }
    }

    const relTop = Math.max(0, Math.round(bb.top - editorBox.top - PAD_Y));
    const relBottom = Math.round(bb.bottom - editorBox.top + PAD_Y);
    const relLeft = Math.max(0, Math.round(bb.left - editorBox.left - PAD_X));
    const relRight = Math.min(editorBox.width, Math.round(bb.right - editorBox.left + PAD_X));

    if (relBottom <= 0 || relRight <= 0 || relLeft >= editorBox.width) continue;

    const leftAvail = relLeft;
    const rightAvail = editorBox.width - relRight;

    let mode: 'left' | 'right' | 'full';
    let spacerWidth: number;

    if (
      wrapMode === 'top-bottom' ||
      (leftAvail < MIN_READABLE_COL && rightAvail < MIN_READABLE_COL)
    ) {
      mode = 'full';
      spacerWidth = editorBox.width;
    } else if (rightAvail >= leftAvail) {
      mode = 'left';
      spacerWidth = relRight;
    } else {
      mode = 'right';
      spacerWidth = editorBox.width - relLeft;
    }

    items.push({
      id: img.id,
      relTop,
      relBottom,
      mode,
      spacerWidth,
    });
  }

  if (items.length === 0) {
    return { spacers: [], titlePaddingLeft, titlePaddingRight };
  }

  // Iteratively merge overlapping bands so floats never collide or squeeze text below readable width
  let changed = true;
  while (changed) {
    changed = false;

    // 1. Expand 'full' items across any vertically overlapping items
    for (let i = 0; i < items.length; i++) {
      if (items[i].mode !== 'full') continue;
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        if (overlapsVertically(items[i], items[j])) {
          items[i] = {
            ...items[i],
            relTop: Math.min(items[i].relTop, items[j].relTop),
            relBottom: Math.max(items[i].relBottom, items[j].relBottom),
          };
          items.splice(j, 1);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
    if (changed) continue;

    // 2. Merge overlapping same-side items ('left'+'left' or 'right'+'right')
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        if (items[i].mode === items[j].mode && overlapsVertically(items[i], items[j])) {
          items[i] = {
            ...items[i],
            relTop: Math.min(items[i].relTop, items[j].relTop),
            relBottom: Math.max(items[i].relBottom, items[j].relBottom),
            spacerWidth: Math.max(items[i].spacerWidth, items[j].spacerWidth),
          };
          items.splice(j, 1);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
    if (changed) continue;

    // 3. If a left and right item overlap vertically and pinch the middle channel < 120px, convert to 'full'
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (
          a.mode !== b.mode &&
          a.mode !== 'full' &&
          b.mode !== 'full' &&
          overlapsVertically(a, b) &&
          a.spacerWidth + b.spacerWidth > editorBox.width - 120
        ) {
          items[i] = {
            id: `${a.id}-${b.id}`,
            relTop: Math.min(a.relTop, b.relTop),
            relBottom: Math.max(a.relBottom, b.relBottom),
            mode: 'full',
            spacerWidth: editorBox.width,
          };
          items.splice(j, 1);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }

  items.sort((a, b) => a.relTop - b.relTop);

  const spacers: ImageWrapSpacer[] = [];
  let leftY = 0;
  let rightY = 0;
  let activeLeftW = 0;
  let activeRightW = 0;

  for (const item of items) {
    if (item.mode === 'full') {
      const startY = Math.max(leftY, rightY);
      const height = Math.max(0, item.relBottom - startY);
      const insetTop = Math.max(0, item.relTop - startY);
      if (height > 0) {
        spacers.push({
          key: item.id,
          float: 'left',
          clear: 'both',
          width: '100%',
          height,
          insetTop,
        });
      }
      leftY = item.relBottom;
      rightY = item.relBottom;
      activeLeftW = 0;
      activeRightW = 0;
    } else if (item.mode === 'left') {
      const collidesRight =
        rightY > leftY && item.spacerWidth + activeRightW > editorBox.width - 12;
      const startY = collidesRight ? Math.max(leftY, rightY) : leftY;
      const clear: ImageWrapSpacer['clear'] = collidesRight ? 'both' : 'left';
      const height = Math.max(0, item.relBottom - startY);
      const insetTop = Math.max(0, item.relTop - startY);
      if (height > 0) {
        spacers.push({
          key: item.id,
          float: 'left',
          clear,
          width: `${Math.min(editorBox.width, item.spacerWidth)}px`,
          height,
          insetTop,
        });
      }
      leftY = item.relBottom;
      activeLeftW = item.spacerWidth;
    } else {
      const collidesLeft =
        leftY > rightY && item.spacerWidth + activeLeftW > editorBox.width - 12;
      const startY = collidesLeft ? Math.max(leftY, rightY) : rightY;
      const clear: ImageWrapSpacer['clear'] = collidesLeft ? 'both' : 'right';
      const height = Math.max(0, item.relBottom - startY);
      const insetTop = Math.max(0, item.relTop - startY);
      if (height > 0) {
        spacers.push({
          key: item.id,
          float: 'right',
          clear,
          width: `${Math.min(editorBox.width, item.spacerWidth)}px`,
          height,
          insetTop,
        });
      }
      rightY = item.relBottom;
      activeRightW = item.spacerWidth;
    }
  }

  return {
    spacers,
    titlePaddingLeft,
    titlePaddingRight,
  };
}
