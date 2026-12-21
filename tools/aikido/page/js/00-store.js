// Storage that never throws (private windows, blocked storage).
var store = {
  get: function (k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set: function (k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  }
};
