import { DataTypes } from 'sequelize';
import sequelize from '../sequelize.js';

const RefreshToken = sequelize.define('RefreshToken', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    user_id: { type: DataTypes.UUID, allowNull: false },
    token_hash: { type: DataTypes.TEXT, allowNull: false },
    revoked_at: { type: DataTypes.DATE, allowNull: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
}, {
    tableName: 'refresh_tokens',
    underscored: true,
    timestamps: false,
});

export default RefreshToken;
