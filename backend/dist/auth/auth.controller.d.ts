import { Request } from 'express';
import { AuthService } from './auth.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';
type AuthenticatedRequest = Request & {
    user: AuthenticatedUser;
};
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    register(dto: RegisterDto): Promise<{
        user: {
            fullName: string;
            email: string;
            phone: string | null;
            id: string;
            role: import(".prisma/client").$Enums.Role;
            status: import(".prisma/client").$Enums.UserStatus;
            createdAt: Date;
        };
        accessToken: string;
    }>;
    login(dto: LoginDto): Promise<{
        user: {
            id: string;
            fullName: string;
            email: string;
            phone: string | null;
            role: import(".prisma/client").$Enums.Role;
            status: "ACTIVE";
            createdAt: Date;
        };
        accessToken: string;
    }>;
    me(request: AuthenticatedRequest): Express.User & AuthenticatedUser;
    listAdmins(): import(".prisma/client").Prisma.PrismaPromise<{
        fullName: string;
        email: string;
        phone: string | null;
        id: string;
        role: import(".prisma/client").$Enums.Role;
        status: import(".prisma/client").$Enums.UserStatus;
        createdAt: Date;
    }[]>;
    createAdmin(dto: CreateAdminDto): Promise<{
        user: {
            fullName: string;
            email: string;
            phone: string | null;
            id: string;
            role: import(".prisma/client").$Enums.Role;
            status: import(".prisma/client").$Enums.UserStatus;
            createdAt: Date;
        };
    }>;
}
export {};
