import { forwardRef } from 'react';

const RainbowButton = forwardRef(function RainbowButton({ children, className = '', ...props }, ref) {
  return (
    <button ref={ref} className={`react-rainbow-button ${className}`.trim()} {...props}>
      <span className="react-rainbow-button__surface">{children}</span>
    </button>
  );
});

export default RainbowButton;
