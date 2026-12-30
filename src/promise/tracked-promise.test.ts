import { TrackedPromise } from './tracked-promise';

describe('Tracked Promise', function(){
  it('wraps a promise', function(){
    const tp = new TrackedPromise((resolve) => { resolve('promise run') });
    expect(tp.getPromise()).toBeDefined();
    expect(tp.getState()).toBe('fulfilled');
    expect(tp.isFulfilled()).toBe(true);
    expect(tp.isPending()).toBe(false);
    expect(tp.isRejected()).toBe(false);
    expect(tp.getValue()).toBe('promise run');
  });

  it('returns pending status', function(){
    const tp = new TrackedPromise((resolve) => { setTimeout(() => {resolve('promise run')}, 500) });
    expect(tp.getState()).toBe('pending');
    expect(tp.isFulfilled()).toBe(false);
    expect(tp.isPending()).toBe(true);
    expect(tp.isRejected()).toBe(false);
  });

  it('returns rejected status', async function(){
    const tp = new TrackedPromise((r, reject) => { reject(new Error('promise error')) });
    try {
      await tp;
    } catch(error: any){
      expect(error.message).toBe('promise error');
    }
    expect(tp.getState()).toBe('rejected');
    expect(tp.isFulfilled()).toBe(false);
    expect(tp.isPending()).toBe(false);
    expect(tp.isRejected()).toBe(true);
    expect(tp.getError()).toBeDefined();
  });
  

  it('allows await', async function(){
    const result = await new TrackedPromise((resolve) => { resolve('promise run') });
    expect(result).toBe('promise run');
  });

  it('allows try catch', async function(){
    try{
      await new TrackedPromise((resolve, reject) => { reject(new Error('promise error')) });
      expect.fail('should fail before');
    } catch(error: any) {
      expect(error.message).toBe('promise error');
    }
  });

  it('allows use then', function(){
    return new TrackedPromise((resolve) => { resolve('promise run') }).then(result => {
      expect(result).toBe('promise run');
    })
  })

  it('allows use catch', function(){
    return new TrackedPromise((resolve, reject) => { reject(new Error('promise error')) }).catch(error => {
      expect(error.message).toBe('promise error');
    });
  });

  it('allows use finally', function(){
    return new TrackedPromise((resolve) => { resolve('promise run') }).finally(() => {});
  });

  it('sets the state to rejected on fail', function(){
    const p = new TrackedPromise((resolve, reject) => { reject(new Error('promise error')) });
    p.catch(() => {});
    expect(p.getState()).toBe('rejected')
  });

  it('sets the state to pending when running', function(){
    const p = new TrackedPromise(async (resolve) => { 
      await new Promise(resolve => setTimeout(resolve, 1000));
      resolve(true);
    });
    expect(p.getState()).toBe('pending')
  });

  it('sets the state to rejected when the executor throws', async function(){
    const p = new TrackedPromise(() => { throw new Error('executor error') });
    p.catch(() => {});
    expect(p.getState()).toBe('rejected');
    expect(p.getError().message).toBe('executor error');
    await expect(p.getPromise()).rejects.toThrow('executor error');
  });

  it('sets the state to rejected when an async executor throws', async function(){
    const p = new TrackedPromise(async () => { throw new Error('async executor error') });
    p.catch(() => {});
    await expect(p.getPromise()).rejects.toThrow('async executor error');
    expect(p.getState()).toBe('rejected');
    expect(p.getError().message).toBe('async executor error');
  });

  it('keeps the first settlement when resolve and reject are both called', async function(){
    const p = new TrackedPromise<string>((resolve, reject) => {
      resolve('promise run');
      reject(new Error('too late'));
    });
    expect(p.getState()).toBe('fulfilled');
    expect(p.getValue()).toBe('promise run');
    await expect(p.getPromise()).resolves.toBe('promise run');

    const q = new TrackedPromise<string>((resolve, reject) => {
      reject(new Error('promise error'));
      resolve('too late');
    });
    q.catch(() => {});
    expect(q.getState()).toBe('rejected');
    expect(q.getError().message).toBe('promise error');
    await expect(q.getPromise()).rejects.toThrow('promise error');
  });

  it('stays pending while a resolved thenable is pending, then follows it', async function(){
    let settle: (value: string) => void = () => {};
    const p = new TrackedPromise<string>((resolve) => {
      resolve(new Promise<string>((r) => { settle = r; }) as unknown as string);
    });
    expect(p.getState()).toBe('pending');
    settle('promise run');
    await expect(p.getPromise()).resolves.toBe('promise run');
    expect(p.getState()).toBe('fulfilled');
    expect(p.getValue()).toBe('promise run');

    const q = new TrackedPromise<string>((resolve) => {
      resolve(Promise.reject(new Error('thenable error')) as unknown as string);
    });
    q.catch(() => {});
    expect(q.getState()).toBe('pending');
    await expect(q.getPromise()).rejects.toThrow('thenable error');
    expect(q.getState()).toBe('rejected');
    expect(q.getError().message).toBe('thenable error');
  });

  it('rejects when a resolved thenable has a throwing then getter', async function(){
    const evil = {};
    Object.defineProperty(evil, 'then', { get() { throw new Error('then getter error'); } });
    const p = new TrackedPromise<string>((resolve) => {
      resolve(evil as unknown as string);
    });
    p.catch(() => {});
    expect(p.getState()).toBe('rejected');
    await expect(p.getPromise()).rejects.toThrow('then getter error');
  });
});