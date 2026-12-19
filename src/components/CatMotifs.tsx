export function CatBrandIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Ears */}
      <path
        d="M6.5 13.5L7.8 5.8C8 4.7 9.4 4.3 10.2 5.1L14 8.8H18L21.8 5.1C22.6 4.3 24 4.7 24.2 5.8L25.5 13.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Head */}
      <path
        d="M6 16.5C6 11.8 10.2 8.8 16 8.8C21.8 8.8 26 11.8 26 16.5C26 22.3 21.6 26.2 16 26.2C10.4 26.2 6 22.3 6 16.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Eyes */}
      <circle cx="12.2" cy="16.4" r="1.35" fill="currentColor" />
      <circle cx="19.8" cy="16.4" r="1.35" fill="currentColor" />
      {/* Tiny nose & smile */}
      <path
        d="M14.9 18.8L16 19.8L17.1 18.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 21.1C14.3 21.9 15.4 21.8 16 20.9C16.6 21.8 17.7 21.9 18.5 21.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Whiskers */}
      <path
        d="M3.2 17.2H6.2M3.6 20.2L6.5 19.4M28.8 17.2H25.8M28.4 20.2L25.5 19.4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CatPawIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="6.2" cy="10.2" r="2.1" />
      <circle cx="10.2" cy="7.2" r="2.1" />
      <circle cx="14.2" cy="7.2" r="2.1" />
      <circle cx="18.1" cy="10.2" r="2.1" />
      <path d="M12 11.4C9.1 11.4 6.9 13.7 6.9 16.2C6.9 18.1 8.4 19.4 10.3 19.4C11.1 19.4 11.6 19.1 12 19.1C12.4 19.1 12.9 19.4 13.7 19.4C15.6 19.4 17.1 18.1 17.1 16.2C17.1 13.7 14.9 11.4 12 11.4Z" />
    </svg>
  );
}
