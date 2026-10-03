/** Turns the API's validation text ("Invalid request: Value for field 'phone' too small…") into something a customer can act on. */
export const friendlyError = (message: string, fallback: string) =>
  !/^Invalid request/i.test(message)
    ? message || fallback
    : /phone/i.test(message)
      ? "Enter your 11-digit mobile number, e.g. 01712345678."
      : /email/i.test(message)
        ? "That email address doesn't look right."
        : "Please check the details and try again."
