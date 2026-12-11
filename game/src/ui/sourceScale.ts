import type Phaser from 'phaser';

// How much of its original size a texture's picture now has (1 when not shrunk). Code that
// crops a texture's source with drawImage multiplies its original-pixel boxes by this.
export function sourceScale(texture: Phaser.Textures.Texture): number {
  const source = texture.source[0];
  const width = (source.image as { width: number }).width;
  return source.width > 0 && width > 0 ? width / source.width : 1;
}
