SET XACT_ABORT ON;

BEGIN TRY
  BEGIN TRANSACTION;

  IF OBJECT_ID(N'dbo.KpiSettings', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.KpiSettings (
      KpiSettingsId BIGINT IDENTITY(1,1) NOT NULL,
      ProjectKey NVARCHAR(50) NOT NULL,
      CompletionRiskBelow DECIMAL(5,2) NOT NULL,
      CompletionTargetAt DECIMAL(5,2) NOT NULL,
      BlockageCriticalAbove DECIMAL(5,2) NOT NULL,
      ReliabilityCriticalBelow DECIMAL(5,2) NOT NULL,
      ReliabilityStableAt DECIMAL(5,2) NOT NULL,
      QualityRiskBelow DECIMAL(5,2) NOT NULL,
      QualityTargetAt DECIMAL(5,2) NOT NULL,
      LoadOverloadedAbove DECIMAL(5,2) NOT NULL,
      IsActive BIT NOT NULL,
      EffectiveFromUtc DATETIME2(3) NOT NULL,
      EffectiveToUtc DATETIME2(3) NULL,
      CONSTRAINT PK_KpiSettings PRIMARY KEY (KpiSettingsId)
    );
  END;

  IF OBJECT_ID(N'dbo.SprintSnapshots', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.SprintSnapshots (
      SprintSnapshotId BIGINT IDENTITY(1,1) NOT NULL,
      KpiSettingsId BIGINT NULL,
      ProjectKey NVARCHAR(50) NOT NULL,
      ProjectName NVARCHAR(200) NULL,
      EpicKey NVARCHAR(50) NULL,
      SprintId NVARCHAR(100) NOT NULL,
      SprintName NVARCHAR(200) NULL,
      Scope VARCHAR(10) NOT NULL,
      CapturedAtUtc DATETIME2(3) NOT NULL,
      CONSTRAINT PK_SprintSnapshots PRIMARY KEY (SprintSnapshotId)
    );
  END;

  IF OBJECT_ID(N'dbo.KpiSnapshots', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.KpiSnapshots (
      SprintSnapshotId BIGINT NOT NULL,
      Velocity DECIMAL(10,2) NULL,
      CompletionRate DECIMAL(5,2) NULL,
      PlannedStoryPoints DECIMAL(10,2) NULL,
      DeliveredStoryPoints DECIMAL(10,2) NULL,
      RemainingStoryPoints DECIMAL(10,2) NULL,
      TicketsToDo INT NULL,
      TicketsInProgress INT NULL,
      TicketsTesting INT NULL,
      TicketsDone INT NULL,
      TicketsBlocked INT NULL,
      TotalTickets INT NULL,
      BlockageRate DECIMAL(5,2) NULL,
      OpenBugs INT NULL,
      CriticalBugs INT NULL,
      FixedBugs INT NULL,
      QualityRate DECIMAL(5,2) NULL,
      ReliabilityRate DECIMAL(5,2) NULL,
      AuthoredCommitCount INT NULL,
      MergeCommitCount INT NULL,
      PullRequestCount INT NULL,
      MergedPullRequestCount INT NULL,
      ReviewCount INT NULL,
      ApprovalCount INT NULL,
      CONSTRAINT PK_KpiSnapshots PRIMARY KEY (SprintSnapshotId)
    );
  END;

  IF OBJECT_ID(N'dbo.AdminUsers', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.AdminUsers (
      AdminUserId BIGINT IDENTITY(1,1) NOT NULL,
      Username NVARCHAR(100) NOT NULL,
      PasswordHash NVARCHAR(255) NOT NULL,
      DisplayName NVARCHAR(150) NOT NULL,
      IsActive BIT NOT NULL CONSTRAINT DF_AdminUsers_IsActive DEFAULT (1),
      CreatedAtUtc DATETIME2(3) NOT NULL CONSTRAINT DF_AdminUsers_CreatedAtUtc DEFAULT (SYSUTCDATETIME()),
      LastLoginAtUtc DATETIME2(3) NULL,
      CONSTRAINT PK_AdminUsers PRIMARY KEY (AdminUserId)
    );
  END;

  IF OBJECT_ID(N'dbo.AdminRememberSessions', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.AdminRememberSessions (
      TokenHash BINARY(32) NOT NULL,
      AdminUserId BIGINT NOT NULL,
      CreatedAtUtc DATETIME2(3) NOT NULL CONSTRAINT DF_AdminRememberSessions_CreatedAtUtc DEFAULT (SYSUTCDATETIME()),
      CONSTRAINT PK_AdminRememberSessions PRIMARY KEY (TokenHash)
    );
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.foreign_keys
    WHERE name = N'FK_SprintSnapshots_KpiSettings'
      AND parent_object_id = OBJECT_ID(N'dbo.SprintSnapshots')
  )
  BEGIN
    ALTER TABLE dbo.SprintSnapshots WITH CHECK
      ADD CONSTRAINT FK_SprintSnapshots_KpiSettings
      FOREIGN KEY (KpiSettingsId)
      REFERENCES dbo.KpiSettings (KpiSettingsId);
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'UX_AdminUsers_Username'
      AND object_id = OBJECT_ID(N'dbo.AdminUsers')
  )
  BEGIN
    CREATE UNIQUE INDEX UX_AdminUsers_Username
      ON dbo.AdminUsers (Username);
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.foreign_keys
    WHERE name = N'FK_AdminRememberSessions_AdminUsers'
      AND parent_object_id = OBJECT_ID(N'dbo.AdminRememberSessions')
  )
  BEGIN
    ALTER TABLE dbo.AdminRememberSessions WITH CHECK
      ADD CONSTRAINT FK_AdminRememberSessions_AdminUsers
      FOREIGN KEY (AdminUserId)
      REFERENCES dbo.AdminUsers (AdminUserId)
      ON DELETE CASCADE;
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_AdminRememberSessions_AdminUserId'
      AND object_id = OBJECT_ID(N'dbo.AdminRememberSessions')
  )
  BEGIN
    CREATE INDEX IX_AdminRememberSessions_AdminUserId
      ON dbo.AdminRememberSessions (AdminUserId);
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.foreign_keys
    WHERE name = N'FK_KpiSnapshots_SprintSnapshots'
      AND parent_object_id = OBJECT_ID(N'dbo.KpiSnapshots')
  )
  BEGIN
    ALTER TABLE dbo.KpiSnapshots WITH CHECK
      ADD CONSTRAINT FK_KpiSnapshots_SprintSnapshots
      FOREIGN KEY (SprintSnapshotId)
      REFERENCES dbo.SprintSnapshots (SprintSnapshotId);
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = N'CK_SprintSnapshots_Scope'
      AND parent_object_id = OBJECT_ID(N'dbo.SprintSnapshots')
  )
  BEGIN
    ALTER TABLE dbo.SprintSnapshots WITH CHECK
      ADD CONSTRAINT CK_SprintSnapshots_Scope
      CHECK (Scope IN ('Global', 'Web', 'Mobile'));
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'UX_KpiSettings_ActiveProject'
      AND object_id = OBJECT_ID(N'dbo.KpiSettings')
  )
  BEGIN
    CREATE UNIQUE INDEX UX_KpiSettings_ActiveProject
      ON dbo.KpiSettings (ProjectKey)
      WHERE IsActive = 1;
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_SprintSnapshots_History'
      AND object_id = OBJECT_ID(N'dbo.SprintSnapshots')
  )
  BEGIN
    CREATE INDEX IX_SprintSnapshots_History
      ON dbo.SprintSnapshots (
        ProjectKey,
        EpicKey,
        SprintId,
        Scope,
        CapturedAtUtc DESC
      );
  END;

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0
    ROLLBACK TRANSACTION;
  THROW;
END CATCH;
