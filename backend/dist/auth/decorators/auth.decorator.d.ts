import { Role } from '@prisma/client';
export declare const Auth: (...roles: Role[]) => <TFunction extends Function, Y>(target: TFunction | object, propertyKey?: string | symbol, descriptor?: TypedPropertyDescriptor<Y>) => void;
