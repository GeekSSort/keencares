import React from "react"

import { IconProps } from "types/icon"
import { Icon } from "./kc-icons"

/** Kept for its old callers; drawn from the shop's Phosphor set. */
const EyeOff: React.FC<IconProps> = ({ size = "20", className }) => <Icon name="eyeOff" size={Number(size)} className={className} />

export default EyeOff
