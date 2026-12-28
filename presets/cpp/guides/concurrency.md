# Concurrency

- Start with one thread. Add one when something measured blocks.
- Threads are `std::jthread` with a `std::stop_token`. Never `detach`.
- Share by message passing (a queue) before sharing memory.
- Shared data sits next to the mutex that guards it, in one class. Lock with `std::scoped_lock`; never `lock()` by hand.
- Never call unknown code (a callback, a virtual method from outside) while holding a lock.
- `std::atomic` for one flag or counter only. More than one value needs a mutex.
- A real-time callback (audio, frame) never allocates, locks, logs or does I/O.
- The UI thread never waits for disk, network or decoding.

```cpp
class OrderCache {
public:
    void put(const core::Order& order) {
        const std::scoped_lock lock{mutex_};
        orders_.insert_or_assign(order.id.value, order);
    }

private:
    std::mutex mutex_;
    std::map<std::int64_t, core::Order> orders_;   // guarded by mutex_
};
```

A test that only passes with a sleep is a bug. Run threaded code under the thread sanitizer when it changes.
