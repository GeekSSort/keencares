import { Module } from "@medusajs/framework/utils"
import KcModuleService from "./service"

export const KC_MODULE = "kc"

export default Module(KC_MODULE, { service: KcModuleService })
