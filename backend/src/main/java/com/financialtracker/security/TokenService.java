package com.financialtracker.security;

import com.financialtracker.user.entity.Account;
import com.financialtracker.user.repository.IdentityStore;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.security.*;
import java.time.Instant;
import java.util.*;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;

@Component
public class TokenService {
    private static final String ISSUER="financial-tracker";
    private final SecureRandom random=new SecureRandom();
    private final SecretKeySpec key;
    private final JwtEncoder encoder;
    public final long accessSeconds;
    public final long refreshSeconds;

    public TokenService(@Value("${app.secret}") String secret,
            @Value("${app.access-seconds}") long access, @Value("${app.refresh-seconds}") long refresh) {
        byte[] bytes=Base64.getDecoder().decode(secret);
        if(bytes.length!=32 || access<30 || access>900 || refresh<=access || refresh>2592000)
            throw new IllegalArgumentException("Invalid JWT key length or token lifetime");
        key=new SecretKeySpec(bytes,"HmacSHA256");
        encoder=new NimbusJwtEncoder(new ImmutableSecret<>(key));
        accessSeconds=access;
        refreshSeconds=refresh;
    }
    @Bean
    JwtDecoder decoder(IdentityStore store) {
        var decoder=NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(ISSUER));
        return token -> {
            Jwt jwt=decoder.decode(token);
            if(jwt.getExpiresAt()==null || !jwt.getExpiresAt().isAfter(Instant.now()) ||
                !store.valid(UUID.fromString(jwt.getClaimAsString("sid")),
                    UUID.fromString(jwt.getSubject()),jwt.getClaimAsString("role")))
                throw new BadJwtException("Session expired");
            return jwt;
        };
    }
    public String access(Account user, UUID session) {
        Instant now=Instant.now();
        var claims=JwtClaimsSet.builder().issuer(ISSUER).subject(user.id().toString())
            .issuedAt(now).expiresAt(now.plusSeconds(accessSeconds)).id(UUID.randomUUID().toString())
            .claim("sid",session.toString()).claim("role",user.role()).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claims)).getTokenValue();
    }
    public String refresh() {
        byte[] bytes=new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
    public String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch(NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
