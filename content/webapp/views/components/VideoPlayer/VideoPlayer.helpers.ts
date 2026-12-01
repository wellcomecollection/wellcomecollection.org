export function getVideoAspectRatio(video: object): string {
  const width = 'width' in video ? video.width : undefined;
  const height = 'height' in video ? video.height : undefined;
  return width && height ? `${width} / ${height}` : '16 / 9';
}
