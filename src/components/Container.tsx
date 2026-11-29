import type { ReactNode } from "react";

type ContainerProps = {
  children: ReactNode;
  className?: string;
};

export function Container({ children, className = "" }: ContainerProps) {
  return (
    <div
      className={`w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 2xl:px-12 ${className}`.trim()}
    >
      {children}
    </div>
  );
}
