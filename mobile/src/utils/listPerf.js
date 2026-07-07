// FlatList performans ayarları — uzun listelerde kaydırmayı akıcılaştırır.
export const LIST_PERF = {
  initialNumToRender: 6,
  maxToRenderPerBatch: 8,
  windowSize: 7,
  removeClippedSubviews: true,
  updateCellsBatchingPeriod: 50,
};
