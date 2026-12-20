
(function (RR) {
  'use strict';

  class EventEmitter {
    constructor() {
      this._listeners = {};
    }


    on(ev, fn) {
      (this._listeners[ev] = this._listeners[ev] || []).push(fn);
      return () => this.off(ev, fn);
    }

    off(ev, fn) {
      const list = this._listeners[ev];
      if (list) this._listeners[ev] = list.filter((f) => f !== fn);
    }

    emit(ev, ...args) {
      (this._listeners[ev] || []).slice().forEach((f) => f(...args));
    }
  }

  RR.EventEmitter = EventEmitter;
})((window.RR = window.RR || {}));