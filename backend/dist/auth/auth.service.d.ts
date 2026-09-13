import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
export declare class AuthService {
    private readonly prisma;
    private readonly jwtService;
    constructor(prisma: PrismaService, jwtService: JwtService);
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
    listAdmins(): Prisma.PrismaPromise<{
        fullName: string;
        email: string;
        phone: string | null;
        id: string;
        role: import(".prisma/client").$Enums.Role;
        status: import(".prisma/client").$Enums.UserStatus;
        createdAt: Date;
    }[]>;
    private signToken;
}
