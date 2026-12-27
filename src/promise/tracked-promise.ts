type PromiseState = 'pending' | 'fulfilled' | 'rejected';

export class TrackedPromise<T> {
  promise: Promise<T>;
  error: any;
  state: PromiseState;
  value?: T;

  constructor(executor: (resolve: (value: T) => void, reject: (reason?: any) => void) => void){
    this.state = 'pending';

    this.promise = new Promise<T>((resolve, reject) => {
      // A native promise settles once: the first resolve/reject wins, and a
      // resolve with a thenable locks the promise to that thenable. Mirror
      // that here, or the tracked state can disagree with the promise itself
      // (e.g. 'rejected' for a promise that fulfilled, or 'pending' forever
      // when the executor throws, which blocks overlap prevention).
      let locked = false;

      const fulfill = (value: T) => {
        this.state = 'fulfilled';
        this.value = value;
        resolve(value);
      };

      const fail = (error: any) => {
        this.state = 'rejected';
        this.error = error;
        reject(error);
      };

      const onResolve = (value: T) => {
        if (locked) return;
        locked = true;

        const thenable = value as PromiseLike<T> | null | undefined;
        try {
          if (thenable && (typeof thenable === 'object' || typeof thenable === 'function')
              && typeof thenable.then === 'function') {
            // Stay pending until the thenable settles, like the promise does.
            Promise.resolve(thenable).then(fulfill, fail);
            return;
          }
        } catch (error) {
          // A throwing `then` getter rejects the promise, as natively.
          fail(error);
          return;
        }

        fulfill(value);
      };

      const onReject = (error: any) => {
        if (locked) return;
        locked = true;
        fail(error);
      };

      try {
        const result = executor(onResolve, onReject) as unknown;
        // An async executor's throw rejects the promise it returns, which
        // nothing else observes: route it to onReject instead of leaving
        // the tracked state pending and the rejection unhandled.
        if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
          (result as PromiseLike<unknown>).then(undefined, onReject);
        }
      } catch (error) {
        onReject(error);
      }
    });
  }

  getPromise(): Promise<T> {
    return this.promise;
  }

  getState(): PromiseState {
    return this.state;
  }

  isPending(): boolean {
    return this.state === 'pending';
  }

  isFulfilled(): boolean {
    return this.state === 'fulfilled';
  }

  isRejected(): boolean {
    return this.state === 'rejected';
  }

  getValue(): T | undefined {
    return this.value;
  }

  getError(): any {
    return this.error;
  }

  then<TResult1 = T, TResult2 = never>(
    onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null
  ): Promise<TResult1 | TResult2> {
    return this.promise.then(onfulfilled, onrejected);
  }

  catch<TResult = never>(
    onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null
  ): Promise<T | TResult> {
    return this.promise.catch(onrejected);
  }

  finally(onfinally?: (() => void) | undefined | null): Promise<T> {
    return this.promise.finally(onfinally);
  }
}