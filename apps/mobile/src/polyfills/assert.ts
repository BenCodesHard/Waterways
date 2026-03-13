type AssertFunction = ((value: unknown, message?: string) => asserts value) & {
  ok: (value: unknown, message?: string) => asserts value;
};

const assert: AssertFunction = ((value: unknown, message?: string) => {
  if (!value) {
    throw new Error(message ?? 'Assertion failed');
  }
}) as AssertFunction;

assert.ok = assert;

export default assert;