package com.mediamind;

import com.mediamind.integration.AiServiceClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.sql.Connection;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies that the PostgreSQL Flyway migration creates every table and column
 * required by Hibernate entity validation without mismatches.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:pg_validate;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration/postgresql",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.PostgreSQLDialect",
        "app.storage.root=./target/test-pg-storage",
        "app.ai-service.url=http://localhost:18001",
        "app.ai-service.internal-key=test-internal-key"
})
class PostgresSchemaValidationTest {

    @Autowired
    private DataSource dataSource;

    @MockitoBean
    private AiServiceClient aiServiceClient;

    @Test
    void flywayPostgresSchemaMatchesJpaEntities() throws Exception {
        try (Connection conn = dataSource.getConnection()) {
            assertThat(conn.isValid(2)).isTrue();
        }
    }
}
