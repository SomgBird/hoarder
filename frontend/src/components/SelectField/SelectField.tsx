import type { ComponentPropsWithRef } from "react";
import styles from "./SelectField.module.css";

export function SelectField({ className, ...props }: ComponentPropsWithRef<"select">) {
  return <span className={className ? `${styles.control} ${className}` : styles.control}>
    <select {...props} />
  </span>;
}
