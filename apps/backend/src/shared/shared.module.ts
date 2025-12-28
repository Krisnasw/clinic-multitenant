import { Global, Module } from "@nestjs/common";
import { RedisService } from "./redis";

const providers = [
    RedisService,
]

@Global()
@Module({
    providers,
    exports: [...providers],
})
export class SharedModule {}