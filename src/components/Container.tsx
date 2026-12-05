import type { ReactNode } from "react";

type ContainerProps = {
  children: ReactNode;
  className?: string;
};

export function Container({ children, className = "" }: ContainerProps) {
  return (
    <div
      className={`mx-auto w-full max-w-[1360px] px-4 lg:px-6 2xl:max-w-[1600px] min-[1920px]:max-w-[1760px] ${className}`.trim()}
    >
      {children}
    </div>
  );
}
