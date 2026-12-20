/** 스토어 버전 계열을 일부러 나눌 때만 epoch를 올린다(1.1 = 1.1.0 개편). */
module.exports = {
  extraSources: [{ type: 'contents', id: 'gatjidolbom-runtime-epoch', contents: '1.1' }],
};
