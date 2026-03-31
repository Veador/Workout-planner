type EditorErrorStackProps = {
  errors: Array<string | null>;
};

export function EditorErrorStack({ errors }: EditorErrorStackProps) {
  return (
    <>
      {errors.map((errorMessage, index) =>
        errorMessage ? (
          <p
            key={`${index}:${errorMessage}`}
            className="mt-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {errorMessage}
          </p>
        ) : null,
      )}
    </>
  );
}
