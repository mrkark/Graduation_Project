-- =========================================================
-- Bunkai Explorer: Поля пояса, стиля и звания для профиля (Свиток Менкё)
-- =========================================================

SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.Users', 'Belt_Title') IS NULL
    ALTER TABLE dbo.Users ADD Belt_Title NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.Users', 'Belt_Color') IS NULL
    ALTER TABLE dbo.Users ADD Belt_Color NVARCHAR(20) NULL;
GO

IF COL_LENGTH('dbo.Users', 'Belt_Stripes') IS NULL
    ALTER TABLE dbo.Users ADD Belt_Stripes INT NULL;
GO

IF COL_LENGTH('dbo.Users', 'Karate_Style') IS NULL
    ALTER TABLE dbo.Users ADD Karate_Style NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.Users', 'Dojo_Rank') IS NULL
    ALTER TABLE dbo.Users ADD Dojo_Rank NVARCHAR(100) NULL;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Auth_UpdateProfile
    @UserId INT,
    @DisplayName NVARCHAR(100) = NULL,
    @Bio NVARCHAR(MAX) = NULL,
    @AvatarUrl NVARCHAR(500) = NULL,
    @BeltTitle NVARCHAR(100) = NULL,
    @BeltColor NVARCHAR(20) = NULL,
    @BeltStripes INT = NULL,
    @KarateStyle NVARCHAR(100) = NULL,
    @DojoRank NVARCHAR(100) = NULL,
    @SetDisplayName BIT = 0,
    @SetBio BIT = 0,
    @SetAvatarUrl BIT = 0,
    @SetBeltTitle BIT = 0,
    @SetBeltColor BIT = 0,
    @SetBeltStripes BIT = 0,
    @SetKarateStyle BIT = 0,
    @SetDojoRank BIT = 0
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE User_ID = @UserId)
        THROW 50000, N'ERR|404|USER_NOT_FOUND|Пользователь не найден', 1;

    UPDATE dbo.Users
    SET
        Display_Name = CASE WHEN @SetDisplayName = 1 THEN @DisplayName ELSE Display_Name END,
        Bio          = CASE WHEN @SetBio = 1 THEN @Bio ELSE Bio END,
        Avatar_URL   = CASE WHEN @SetAvatarUrl = 1 THEN @AvatarUrl ELSE Avatar_URL END,
        Belt_Title   = CASE WHEN @SetBeltTitle = 1 THEN @BeltTitle ELSE Belt_Title END,
        Belt_Color   = CASE WHEN @SetBeltColor = 1 THEN @BeltColor ELSE Belt_Color END,
        Belt_Stripes = CASE WHEN @SetBeltStripes = 1 THEN @BeltStripes ELSE Belt_Stripes END,
        Karate_Style = CASE WHEN @SetKarateStyle = 1 THEN @KarateStyle ELSE Karate_Style END,
        Dojo_Rank    = CASE WHEN @SetDojoRank = 1 THEN @DojoRank ELSE Dojo_Rank END,
        Updated_At   = SYSUTCDATETIME()
    WHERE User_ID = @UserId;

    SELECT u.*, r.Role_Name
    FROM dbo.Users u
    JOIN dbo.Roles r ON r.Role_ID = u.Role_ID
    WHERE u.User_ID = @UserId;
END
GO
